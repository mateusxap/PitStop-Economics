import type { VoiceCue, VoiceEventKey } from '@pitstop/shared';

interface VoiceClip {
  file: string;
  text: string;
}

type VoiceManifest = Partial<Record<VoiceEventKey, VoiceClip[]>> & {
  questions?: Record<string, VoiceClip>;
};

type CaptionListener = (caption: { text: string; speaking: boolean } | null) => void;

/**
 * Broadcast Announcer Engine + Procedural Web Audio F1 SFX Synthesizer.
 * - Plays pre-generated neural Russian MP3 lines without repeating the last variant.
 * - Enforces priority & cooldown so voice cues never talk over each other.
 * - Gracefully falls back to Web Speech API if an MP3 file is missing.
 */
class ShowAudioEngine {
  private ctx: AudioContext | null = null;
  private manifest: VoiceManifest = {};
  private manifestLoaded = false;
  private muted = false;
  private unlocked = false;
  private currentAudio: HTMLAudioElement | null = null;
  private lastPlayedIndex = new Map<string, number>();
  private lastSpokenAt = 0;
  private lastPriority = 0;
  private captionListeners = new Set<CaptionListener>();

  async preloadManifest(): Promise<void> {
    if (this.manifestLoaded) return;
    try {
      const res = await fetch('/audio/voice/manifest.json');
      if (res.ok) {
        this.manifest = (await res.json()) as VoiceManifest;
        this.manifestLoaded = true;
      }
    } catch {
      // Fallback to SpeechSynthesis if manifest is unavailable
    }
  }

  unlock(): void {
    this.unlocked = true;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    void this.preloadManifest();
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted && this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
      this.notifyCaption(null);
    }
  }

  onCaption(listener: CaptionListener): () => void {
    this.captionListeners.add(listener);
    return () => this.captionListeners.delete(listener);
  }

  private notifyCaption(val: { text: string; speaking: boolean } | null): void {
    for (const fn of this.captionListeners) fn(val);
  }

  async playVoiceCue(cue: VoiceCue): Promise<void> {
    await this.preloadManifest();
    const now = Date.now();
    const isCurrentlyPlaying = Boolean(this.currentAudio && !this.currentAudio.paused);

    // Cooldown guard: ignore lower-priority cues if a higher-priority clip is speaking
    if (isCurrentlyPlaying && cue.priority <= this.lastPriority && now - this.lastSpokenAt < 2500) {
      return;
    }

    const variants = this.manifest[cue.event];
    let chosen: VoiceClip | null = null;
    if (variants && variants.length > 0) {
      const prev = this.lastPlayedIndex.get(cue.event) ?? -1;
      const nextIdx = (prev + 1 + Math.floor(Math.random() * Math.max(1, variants.length - 1))) % variants.length;
      this.lastPlayedIndex.set(cue.event, nextIdx);
      chosen = variants[nextIdx];
    }

    const subtitleText = chosen?.text ?? cue.text;
    this.notifyCaption({ text: subtitleText, speaking: !this.muted && this.unlocked });
    this.lastSpokenAt = now;
    this.lastPriority = cue.priority;

    if (this.muted || !this.unlocked) {
      setTimeout(() => this.notifyCaption(null), 5000);
      return;
    }

    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }

    if (chosen) {
      const audio = new Audio(chosen.file);
      audio.volume = 0.95;
      this.currentAudio = audio;
      audio.onended = () => {
        if (this.currentAudio === audio) {
          this.currentAudio = null;
          this.notifyCaption(null);
        }
      };
      audio.onerror = () => {
        this.speakFallback(subtitleText);
      };
      try {
        await audio.play();
      } catch {
        // Autoplay blocked before user gesture
        setTimeout(() => this.notifyCaption(null), 4500);
      }
    } else {
      this.speakFallback(subtitleText);
    }
  }

  async playQuestionVoice(questionId: string, promptText: string): Promise<void> {
    await this.preloadManifest();
    const clip = this.manifest.questions?.[questionId];
    const subtitleText = promptText;
    this.notifyCaption({ text: subtitleText, speaking: !this.muted && this.unlocked });
    this.lastSpokenAt = Date.now();
    this.lastPriority = 7;

    if (this.muted || !this.unlocked) {
      setTimeout(() => this.notifyCaption(null), 5000);
      return;
    }

    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }

    if (clip) {
      const audio = new Audio(clip.file);
      audio.volume = 0.96;
      this.currentAudio = audio;
      audio.onended = () => {
        if (this.currentAudio === audio) {
          this.currentAudio = null;
          this.notifyCaption(null);
        }
      };
      audio.onerror = () => this.speakFallback(promptText);
      try {
        await audio.play();
      } catch {
        setTimeout(() => this.notifyCaption(null), 4500);
      }
    } else {
      // Custom question edited/created in Admin -> read via Russian SpeechSynthesis
      this.speakFallback(promptText);
    }
  }

  private speakFallback(text: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTimeout(() => this.notifyCaption(null), 4000);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      u.rate = 1.08;
      u.onend = () => this.notifyCaption(null);
      window.speechSynthesis.speak(u);
    } catch {
      setTimeout(() => this.notifyCaption(null), 4000);
    }
  }

  // ============================================================
  // PROCEDURAL WEB AUDIO F1 & SHOW SFX
  // ============================================================

  private beep(freq: number, durationSec: number, type: OscillatorType = 'sine', vol = 0.16, delaySec = 0): void {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  playStartLights(): void {
    // Classic F1 countdown: 3 low beeps + 1 high GO tone!
    this.beep(440, 0.22, 'triangle', 0.18, 0.0);
    this.beep(440, 0.22, 'triangle', 0.18, 0.9);
    this.beep(440, 0.22, 'triangle', 0.18, 1.8);
    this.beep(880, 0.55, 'sawtooth', 0.14, 2.7);
  }

  playTick(): void {
    this.beep(980, 0.07, 'square', 0.06, 0);
  }

  playCorrect(): void {
    this.beep(523.25, 0.12, 'triangle', 0.15, 0);
    this.beep(659.25, 0.14, 'triangle', 0.15, 0.09);
    this.beep(783.99, 0.22, 'triangle', 0.16, 0.18);
  }

  playOvertake(): void {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t0);
    osc.frequency.exponentialRampToValueAtTime(620, t0 + 0.28);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(0.11, t0 + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.34);
  }

  playFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.beep(n, idx === 3 ? 0.65 : 0.18, 'triangle', 0.17, idx * 0.13);
    });
  }
}

export const audioEngine = new ShowAudioEngine();
