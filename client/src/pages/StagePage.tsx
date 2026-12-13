import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Captions,
  CaptionsOff,
  Flame,
  Maximize2,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  AVATARS,
  TEAMS,
  TIMING_PRESETS,
  type ShowSnapshot,
  type TimingPresetKey,
  type VoiceCue,
} from '@pitstop/shared';
import { AnnouncerSubtitle } from '../components/AnnouncerSubtitle';
import { BrandLogo } from '../components/BrandLogo';
import { CodeBugViewer } from '../components/CodeBugViewer';
import { PodiumCelebration } from '../components/PodiumCelebration';
import { QrCard } from '../components/QrCard';
import { RaceTrackCanvas } from '../components/RaceTrackCanvas';
import { audioEngine } from '../lib/audioEngine';
import { getSocket } from '../lib/socket';

interface StagePageProps {
  codeOverride?: string;
  embedded?: boolean;
  highlightPlayerId?: string | null;
}

const TEAM_MAP = Object.fromEntries(TEAMS.map((t) => [t.id, t]));
const AVATAR_MAP = Object.fromEntries(AVATARS.map((a) => [a.id, a]));

export const StagePage: React.FC<StagePageProps> = ({
  codeOverride,
  embedded = false,
  highlightPlayerId = null,
}) => {
  const params = useParams();
  const code = (codeOverride ?? params.code ?? 'PITSTOP').toUpperCase();

  const [snapshot, setSnapshot] = useState<ShowSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [audioUnlocked, setAudioUnlocked] = useState(audioEngine.isUnlocked());
  const [muted, setMuted] = useState(audioEngine.isMuted());
  const [caption, setCaption] = useState<{ text: string; speaking: boolean } | null>(null);
  const [countdownStep, setCountdownStep] = useState(3);

  const prevPhaseRef = useRef<string | null>(null);
  const lastSpokenQuestionIdRef = useRef<string | null>(null);
  const lastTickSecRef = useRef<number>(-1);
  const clockOffsetRef = useRef<number>(0);

  // Sync brand accent CSS variables dynamically!
  useEffect(() => {
    if (!snapshot) return;
    document.documentElement.style.setProperty('--brand-accent', snapshot.branding.accentColor);
    document.documentElement.style.setProperty('--brand-secondary', snapshot.branding.secondaryColor);
  }, [snapshot?.branding.accentColor, snapshot?.branding.secondaryColor]);

  useEffect(() => {
    const unsub = audioEngine.onCaption(setCaption);
    return unsub;
  }, []);

  useEffect(() => {
    const socket = getSocket();

    const subscribe = () => {
      socket.emit('stage:subscribe', { code }, (res) => {
        if (res.ok && res.data) {
          clockOffsetRef.current = res.data.serverNow - Date.now();
          setSnapshot(res.data);
          setError(null);
        } else {
          setError(res.error ?? 'Не удалось подключиться к комнате');
        }
      });
    };

    const onSnapshot = (snap: ShowSnapshot) => {
      if (snap.code !== code) return;
      clockOffsetRef.current = snap.serverNow - Date.now();
      setSnapshot(snap);
    };

    const onVoice = (cue: VoiceCue) => {
      void audioEngine.playVoiceCue(cue);
    };

    socket.on('show:snapshot', onSnapshot);
    socket.on('show:voice', onVoice);
    socket.on('connect', subscribe);

    if (socket.connected) subscribe();

    return () => {
      socket.off('show:snapshot', onSnapshot);
      socket.off('show:voice', onVoice);
      socket.off('connect', subscribe);
    };
  }, [code]);

  // Smooth local timer loop
  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 120);
    return () => clearInterval(iv);
  }, []);

  // Trigger procedural SFX on phase transitions
  useEffect(() => {
    if (!snapshot) return;
    if (prevPhaseRef.current !== snapshot.phase) {
      if (snapshot.phase === 'countdown') {
        audioEngine.playStartLights();
        setCountdownStep(3);
        const t1 = setTimeout(() => setCountdownStep(2), 900);
        const t2 = setTimeout(() => setCountdownStep(1), 1800);
        const t3 = setTimeout(() => setCountdownStep(0), 2700);
        prevPhaseRef.current = snapshot.phase;
        return () => {
          clearTimeout(t1);
          clearTimeout(t2);
          clearTimeout(t3);
        };
      }
      if (snapshot.phase === 'reveal') {
        audioEngine.playOvertake();
      }
      if (snapshot.phase === 'podium') {
        audioEngine.playFanfare();
      }
      prevPhaseRef.current = snapshot.phase;
    }
  }, [snapshot?.phase]);

  // Read each question aloud automatically when phase enters 'question'!
  useEffect(() => {
    if (snapshot?.phase === 'question' && snapshot.currentQuestion) {
      const q = snapshot.currentQuestion;
      if (lastSpokenQuestionIdRef.current !== q.id) {
        lastSpokenQuestionIdRef.current = q.id;
        void audioEngine.playQuestionVoice(q.id, q.prompt);
      }
    } else if (snapshot?.phase === 'lobby') {
      lastSpokenQuestionIdRef.current = null;
    }
  }, [snapshot?.phase, snapshot?.currentQuestion?.id]);

  const remainingMs = useMemo(() => {
    if (!snapshot?.phaseEndsAt) return null;
    return Math.max(0, snapshot.phaseEndsAt - (nowMs + clockOffsetRef.current));
  }, [snapshot?.phaseEndsAt, nowMs]);

  const remainingSec = remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  const totalPhaseMs =
    snapshot?.phaseEndsAt && snapshot.phaseStartedAt
      ? Math.max(1000, snapshot.phaseEndsAt - snapshot.phaseStartedAt)
      : 1000;
  const progressPct = remainingMs !== null ? Math.max(0, Math.min(100, (remainingMs / totalPhaseMs) * 100)) : 100;

  // Tension ticks for last 5 seconds of a question
  useEffect(() => {
    if (snapshot?.phase === 'question' && remainingSec !== null && remainingSec <= 5 && remainingSec > 0) {
      if (lastTickSecRef.current !== remainingSec) {
        lastTickSecRef.current = remainingSec;
        audioEngine.playTick();
      }
    } else {
      lastTickSecRef.current = -1;
    }
  }, [snapshot?.phase, remainingSec]);

  const unlockAudio = () => {
    audioEngine.unlock();
    setAudioUnlocked(true);
    setMuted(false);
    audioEngine.setMuted(false);
  };

  const toggleMute = () => {
    if (!audioUnlocked) {
      unlockAudio();
      return;
    }
    const next = !muted;
    audioEngine.setMuted(next);
    setMuted(next);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  };

  const emitDirector = (
    event: 'director:start_now' | 'director:toggle_pause' | 'director:next_step' | 'director:reset_show',
  ) => {
    if (!audioUnlocked) unlockAudio();
    getSocket().emit(event, { code });
  };

  const addDemoBots = () => {
    if (!audioUnlocked) unlockAudio();
    getSocket().emit('director:add_bots', { code, count: 10 });
  };

  const toggleAutopilot = () => {
    if (!snapshot) return;
    getSocket().emit('director:toggle_autopilot', { code, autopilot: !snapshot.autopilot });
  };

  const toggleSubtitles = () => {
    if (!snapshot) return;
    getSocket().emit('director:toggle_subtitles', { code, showSubtitles: !snapshot.showSubtitles });
  };

  const setPreset = (preset: TimingPresetKey) => {
    getSocket().emit('director:set_preset', { code, preset });
  };

  if (error) {
    return (
      <div className="racing-grid-bg flex min-h-screen flex-col items-center justify-center p-8 text-center">
        <div className="glass-panel max-w-md rounded-2xl p-6">
          <h2 className="text-xl font-bold text-rose-400">Ошибка подключения</h2>
          <p className="mt-2 text-sm text-slate-300">{error}</p>
          <Link to="/" className="mt-4 inline-block rounded-xl bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950">
            На главную
          </Link>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="racing-grid-bg flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
          <p className="mt-3 text-sm font-semibold text-slate-300">Подключаемся к экрану-сцене...</p>
        </div>
      </div>
    );
  }

  const isTeamRound = snapshot.currentQuestion?.kind === 'team_storm';
  const accent = snapshot.branding.accentColor;

  return (
    <div className={`racing-grid-bg relative flex flex-col ${embedded ? 'h-full overflow-y-auto p-3' : 'min-h-screen p-4 md:p-6'}`}>
      {/* Top Broadcast Header */}
      <header className="glass-panel mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
        <div className="flex items-center gap-4">
          <BrandLogo
            companyName={snapshot.branding.companyName}
            logoText={snapshot.branding.logoText}
            accentColor={accent}
            compact={embedded}
          />
          {!embedded && (
            <div className="hidden border-l border-white/10 pl-4 lg:block">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Мероприятие</div>
              <div className="text-sm font-bold text-white">{snapshot.branding.eventTitle}</div>
            </div>
          )}
        </div>

        {/* Live Telemetry & Autonomous Quick Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleAutopilot}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
              snapshot.autopilot
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
            }`}
            title="Переключить автономный автопилот шоу"
          >
            <Zap className="h-3.5 w-3.5" />
            {snapshot.autopilot ? 'Автопилот ВКЛ' : 'Ручной режим'}
          </button>

          <div className="flex items-center gap-1.5 rounded-xl bg-slate-900/90 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-200">
            <Users className="h-3.5 w-3.5 text-cyan-400" />
            {snapshot.players.length}
          </div>

          {!audioUnlocked ? (
            <button
              type="button"
              onClick={unlockAudio}
              className="animate-pulse-glow flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-cyan-300"
            >
              <Volume2 className="h-3.5 w-3.5" /> Включить звук диктора
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMute}
              className="rounded-xl border border-white/10 bg-slate-900/80 p-1.5 text-slate-200 hover:bg-slate-800"
              title={muted ? 'Включить звук' : 'Выключить звук'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
            </button>
          )}

          <button
            type="button"
            onClick={toggleSubtitles}
            className={`rounded-xl border p-1.5 transition ${
              snapshot.showSubtitles
                ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                : 'border-white/10 bg-slate-900/80 text-slate-500 hover:bg-slate-800 hover:text-slate-300'
            }`}
            title={snapshot.showSubtitles ? 'Скрыть субтитры диктора' : 'Показать субтитры диктора'}
          >
            {snapshot.showSubtitles ? <Captions className="h-4 w-4" /> : <CaptionsOff className="h-4 w-4" />}
          </button>

          {snapshot.phase === 'lobby' && (
            <button
              type="button"
              onClick={addDemoBots}
              className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900/80 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
              title="Добавить виртуальных соперников для зрелищной гонки"
            >
              <Bot className="h-3.5 w-3.5 text-cyan-400" /> +10 ботов
            </button>
          )}

          {snapshot.phase !== 'lobby' && snapshot.phase !== 'podium' && (
            <>
              <button
                type="button"
                onClick={() => emitDirector('director:toggle_pause')}
                className="rounded-xl border border-white/15 bg-slate-900/80 p-1.5 text-slate-200 hover:bg-slate-800"
                title={snapshot.paused ? 'Продолжить' : 'Пауза'}
              >
                {snapshot.paused ? <Play className="h-4 w-4 text-emerald-400" /> : <Pause className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => emitDirector('director:next_step')}
                className="rounded-xl border border-white/15 bg-slate-900/80 p-1.5 text-slate-200 hover:bg-slate-800"
                title="Следующий шаг"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => emitDirector('director:reset_show')}
            className="rounded-xl border border-white/15 bg-slate-900/80 p-1.5 text-slate-300 hover:bg-slate-800"
            title="Сбросить шоу в лобби"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {!embedded && (
            <>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="rounded-xl border border-white/15 bg-slate-900/80 p-1.5 text-slate-300 hover:bg-slate-800"
                title="На весь экран"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              <Link
                to="/admin"
                className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20"
              >
                Админка
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Top Announcer Subtitle Strip (non-overlapping, toggleable in settings & header) */}
      <AnnouncerSubtitle
        caption={caption}
        enabled={snapshot.showSubtitles}
        compact={embedded}
        onDisable={toggleSubtitles}
      />

      {/* Spotlight Expert Question Banner (if highlighted by speaker) */}
      <AnimatePresence>
        {snapshot.spotlightQuestion && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5"
          >
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  Вопрос из зала от {snapshot.spotlightQuestion.nickname}
                </div>
                <div className="text-sm font-bold text-white">{snapshot.spotlightQuestion.text}</div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN STAGE BODY */}
      <main className="flex flex-1 flex-col justify-center">
        {/* ================= PHASE 1: LOBBY ================= */}
        {snapshot.phase === 'lobby' && (
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-4 lg:col-span-4">
              <QrCard code={snapshot.code} compact={embedded} />

              <div className="glass-panel rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Темп шоу
                  </span>
                  <div className="flex gap-1">
                    {(['pitch', 'standard', 'kiosk'] as TimingPresetKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPreset(key)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                          snapshot.timingPreset === key
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {key === 'pitch' ? 'Питч 3м' : key === 'standard' ? 'Боевой' : 'Стенд'}
                      </button>
                    ))}
                  </div>
                </div>

                {remainingSec !== null ? (
                  <div className="mt-3 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-center">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Автопилот: старт гонки через
                    </div>
                    <div className="font-mono text-3xl font-black text-white">{remainingSec} с</div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-relaxed text-slate-300">
                    Как только подключится первый участник со смартфона, автопилот сам добавит соперников и запустит обратный отсчёт!
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => emitDirector('director:start_now')}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-black uppercase tracking-wider text-slate-950 shadow-xl transition hover:brightness-110 active:scale-[0.99]"
                  style={{ background: `linear-gradient(135deg, ${accent}, #3B82F6)` }}
                >
                  <Play className="h-4 w-4 fill-current" /> Запустить гонку сейчас
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-4 lg:col-span-8">
              <div className="glass-panel rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-widest text-cyan-300">
                      Лекция — это гонка · Пит-стопы — игра · Финиш — знакомство
                    </div>
                    <h1 className="mt-1 text-2xl font-black tracking-tight text-white md:text-3xl">
                      {snapshot.branding.eventTitle}
                    </h1>
                  </div>
                  <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Главный приз
                    </div>
                    <div className="text-xs font-extrabold text-white">{snapshot.branding.prizeTitle}</div>
                  </div>
                </div>

                {/* 4 Teams Grid */}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {TEAMS.map((t) => {
                    const members = snapshot.players.filter((p) => p.teamId === t.id);
                    return (
                      <div
                        key={t.id}
                        className="rounded-xl border p-3"
                        style={{ borderColor: `${t.color}55`, backgroundColor: t.bg }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-white">{t.emoji} {t.shortName}</span>
                          <span className="font-mono text-xs font-bold text-slate-200">{members.length}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {members.length === 0 ? (
                            <span className="text-[11px] text-slate-400">Ждём пилотов...</span>
                          ) : (
                            members.slice(0, 6).map((m) => (
                              <span
                                key={m.id}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[11px] font-semibold text-slate-100"
                              >
                                {AVATAR_MAP[m.avatarId]?.icon} {m.nickname}
                              </span>
                            ))
                          )}
                          {members.length > 6 && (
                            <span className="text-[11px] font-bold text-slate-300">+{members.length - 6}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <RaceTrackCanvas
                players={snapshot.players}
                teams={snapshot.teams}
                mode="individual"
                accentColor={accent}
                highlightPlayerId={highlightPlayerId}
                height={embedded ? 230 : 285}
              />
            </div>
          </div>
        )}

        {/* ================= PHASE 2: F1 START LIGHTS COUNTDOWN ================= */}
        {snapshot.phase === 'countdown' && (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="mb-6 flex items-center gap-4 rounded-3xl border border-slate-700 bg-slate-950/90 px-8 py-6 shadow-2xl">
              {[3, 2, 1].map((lamp) => {
                const litRed = countdownStep > 0 && countdownStep <= lamp;
                const goGreen = countdownStep === 0;
                return (
                  <div
                    key={lamp}
                    className={`h-16 w-16 rounded-full border-4 transition-all duration-200 md:h-20 md:w-20 ${
                      goGreen
                        ? 'border-emerald-300 bg-emerald-400 shadow-[0_0_40px_#10B981]'
                        : litRed
                          ? 'border-rose-300 bg-rose-500 shadow-[0_0_40px_#EF4444]'
                          : 'border-slate-700 bg-slate-900'
                    }`}
                  />
                );
              })}
            </div>
            <motion.div
              key={countdownStep}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`text-6xl font-black tracking-tight md:text-8xl ${
                countdownStep === 0 ? 'text-emerald-400' : 'text-white'
              }`}
            >
              {countdownStep === 0 ? 'ПОЕХАЛИ!' : countdownStep}
            </motion.div>
            <p className="mt-3 text-base font-semibold text-slate-300">
              {snapshot.players.length} гонщиков на старте · 4 команды · 5 раундов шоу
            </p>
          </div>
        )}

        {/* ================= PHASE 3: ROUND INTRO BUMPER ================= */}
        {snapshot.phase === 'stage_intro' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel mx-auto flex w-full max-w-4xl flex-col items-center rounded-3xl border-cyan-400/35 p-10 text-center shadow-2xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-cyan-500/20 px-4 py-1.5 text-xs font-extrabold uppercase tracking-widest text-cyan-300">
              <Sparkles className="h-4 w-4" /> Раунд {snapshot.currentRoundIndex} из 5
            </div>
            <h2 className="mt-4 text-4xl font-black tracking-tight text-white md:text-5xl">
              {snapshot.currentRoundTitle}
            </h2>
            <p className="mt-3 max-w-2xl text-lg font-medium text-slate-300">
              {snapshot.currentRoundSubtitle}
            </p>
            <div className="mt-6 h-2 w-64 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{ width: `${progressPct}%`, backgroundColor: accent }}
              />
            </div>
          </motion.div>
        )}

        {/* ================= PHASE 4: ACTIVE QUESTION ================= */}
        {snapshot.phase === 'question' && snapshot.currentQuestion && (
          <div className="flex flex-col gap-4">
            {/* Round + Timer Bar */}
            <div className="glass-panel rounded-2xl p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                    {snapshot.currentQuestion.roundTitle}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    Вопрос {snapshot.currentQuestion.questionNumber} / {snapshot.currentQuestion.totalQuestions}
                  </span>
                  {snapshot.currentQuestion.multiplier > 1 && (
                    <span className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950">
                      ×{snapshot.currentQuestion.multiplier} ОЧКИ!
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-slate-300">
                    Ответов: <span className="text-cyan-300">{snapshot.answeredPlayerIds.length}</span> /{' '}
                    {snapshot.currentQuestion.kind === 'duel'
                      ? snapshot.duelFinalistIds.length
                      : snapshot.players.length}
                  </span>
                  <div
                    className={`flex h-11 w-14 items-center justify-center rounded-xl font-mono text-2xl font-black ${
                      remainingSec !== null && remainingSec <= 5
                        ? 'animate-pulse bg-rose-500 text-white'
                        : 'bg-slate-900 text-cyan-300 ring-1 ring-cyan-400/40'
                    }`}
                  >
                    {remainingSec ?? '—'}
                  </div>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: remainingSec !== null && remainingSec <= 5 ? '#EF4444' : accent,
                  }}
                />
              </div>

              <h2 className="mt-3 text-xl font-extrabold leading-snug text-white md:text-2xl">
                {snapshot.currentQuestion.prompt}
              </h2>
            </div>

            {/* Answer Options OR Code Block */}
            {snapshot.currentQuestion.kind === 'find_bug' && snapshot.currentQuestion.codeLines ? (
              <CodeBugViewer
                language={snapshot.currentQuestion.codeLanguage}
                lines={snapshot.currentQuestion.codeLines}
                compact={embedded}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {snapshot.currentQuestion.options?.map((opt, idx) => {
                  const badges = ['A', 'B', 'C', 'D'];
                  const badgeCols = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'];
                  return (
                    <div
                      key={opt.id}
                      className="glass-panel flex items-center gap-3.5 rounded-2xl p-4"
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-lg font-black text-slate-950"
                        style={{ backgroundColor: badgeCols[idx % 4] }}
                      >
                        {badges[idx]}
                      </span>
                      <span className="text-base font-bold text-white md:text-lg">{opt.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Live Compact Race Track */}
            <RaceTrackCanvas
              players={snapshot.players}
              teams={snapshot.teams}
              mode={isTeamRound ? 'team' : 'individual'}
              accentColor={accent}
              highlightPlayerId={highlightPlayerId}
              height={embedded ? 190 : 225}
            />
          </div>
        )}

        {/* ================= PHASE 5: REVEAL + LIVE OVERTAKE TRACK ================= */}
        {snapshot.phase === 'reveal' && snapshot.reveal && snapshot.currentQuestion && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="glass-panel rounded-2xl border-emerald-400/35 p-4 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    Правильный ответ · Точность зала: {snapshot.reveal.accuracyPct}%
                  </span>
                  <div className="flex items-center gap-2">
                    {snapshot.reveal.leaderChanged && snapshot.reveal.newLeaderNickname && (
                      <span className="flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950">
                        <Trophy className="h-3.5 w-3.5" /> Новый лидер: {snapshot.reveal.newLeaderNickname}!
                      </span>
                    )}
                    {snapshot.reveal.hotStreakNicknames.length > 0 && (
                      <span className="flex items-center gap-1 rounded-lg bg-orange-500/20 px-2.5 py-1 text-xs font-bold text-orange-300">
                        <Flame className="h-3.5 w-3.5" /> Серия ×1,5: {snapshot.reveal.hotStreakNicknames[0]}
                      </span>
                    )}
                  </div>
                </div>

                {snapshot.currentQuestion.kind === 'find_bug' && snapshot.currentQuestion.codeLines ? (
                  <div className="mt-3">
                    <CodeBugViewer
                      language={snapshot.currentQuestion.codeLanguage}
                      lines={snapshot.currentQuestion.codeLines}
                      correctBugLine={snapshot.reveal.bugLineIndex}
                      optionCounts={snapshot.reveal.optionCounts}
                      compact
                    />
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {snapshot.currentQuestion.options?.map((opt) => {
                      const isRight = opt.id === snapshot.reveal?.correctOptionId;
                      const cnt = snapshot.reveal?.optionCounts[opt.id] ?? 0;
                      return (
                        <div
                          key={opt.id}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm font-bold ${
                            isRight
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                              : 'border-white/5 bg-slate-900/60 text-slate-400'
                          }`}
                        >
                          <span className="truncate pr-2">{opt.label}</span>
                          <span className="shrink-0 font-mono text-xs">{cnt}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="mt-3 rounded-xl bg-slate-900/80 px-3 py-2 text-xs leading-relaxed text-slate-200 md:text-sm">
                  💡 {snapshot.reveal.explanation}
                </p>
              </div>

              {/* Right: Top-5 Leaderboard Snapshot */}
              <div className="glass-panel rounded-2xl p-4 lg:col-span-5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                    {isTeamRound ? 'Командный зачёт' : 'Лидеры гонки (Топ-5)'}
                  </span>
                  {remainingSec !== null && (
                    <span className="font-mono text-xs text-slate-400">Далее через {remainingSec}с</span>
                  )}
                </div>

                {isTeamRound ? (
                  <div className="space-y-2.5">
                    {snapshot.teams.map((t) => (
                      <div key={t.teamId} className="rounded-xl bg-slate-900/80 p-2.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-white">#{t.rank} {t.name}</span>
                          <span className="font-mono text-cyan-300">
                            {t.score} очк. ({t.lastAccuracyPct}% точность)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{ width: `${Math.max(8, t.lastAccuracyPct)}%`, backgroundColor: t.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {snapshot.players.slice(0, 5).map((p) => {
                      const deltaRank = p.prevRank - p.rank;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl bg-slate-900/80 px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-5 font-mono text-sm font-black text-amber-300">#{p.rank}</span>
                            <span
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-sm"
                              style={{ backgroundColor: `${TEAM_MAP[p.teamId]?.color}30` }}
                            >
                              {AVATAR_MAP[p.avatarId]?.icon}
                            </span>
                            <span className="text-sm font-bold text-white">{p.nickname}</span>
                            {p.streak >= 3 && <span className="text-xs">🔥</span>}
                          </div>
                          <div className="flex items-center gap-2 font-mono text-xs">
                            {p.lastPointsDelta > 0 && (
                              <span className="font-bold text-emerald-400">+{p.lastPointsDelta}</span>
                            )}
                            {deltaRank > 0 && (
                              <span className="rounded bg-emerald-500/20 px-1 text-[10px] font-bold text-emerald-300">
                                ▲{deltaRank}
                              </span>
                            )}
                            <span className="font-extrabold text-white">{p.score}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Hero Animated Race Track */}
            <RaceTrackCanvas
              players={snapshot.players}
              teams={snapshot.teams}
              mode={isTeamRound ? 'team' : 'individual'}
              accentColor={accent}
              highlightPlayerId={highlightPlayerId}
              height={embedded ? 225 : 290}
            />
          </div>
        )}

        {/* ================= PHASE 6: TOP-5 DUEL BETTING ================= */}
        {snapshot.phase === 'betting' && (
          <div className="glass-panel mx-auto w-full max-w-5xl rounded-3xl border-amber-400/35 p-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/20 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-amber-300">
              <Trophy className="h-4 w-4" /> Финишная прямая · Дуэль Топ-5
            </div>
            <h2 className="mt-2 text-3xl font-black text-white">
              Делайте ставки на чемпиона в смартфоне!
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Угадавшие победителя дуэли получат +150 бонусных очков и шанс на утешительный приз!
            </p>
            {remainingSec !== null && (
              <div className="mt-3 font-mono text-2xl font-black text-cyan-300">
                До старта дуэли: {remainingSec} с
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-5">
              {snapshot.duelFinalistIds.map((fid, idx) => {
                const p = snapshot.players.find((x) => x.id === fid);
                if (!p) return null;
                const bets = snapshot.betCounts[fid] ?? 0;
                return (
                  <div
                    key={fid}
                    className="flex flex-col items-center rounded-2xl border border-white/10 bg-slate-900/90 p-4"
                  >
                    <span className="font-mono text-xs font-black text-amber-300">ТОП #{idx + 1}</span>
                    <div
                      className="mt-2 flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
                      style={{ backgroundColor: `${TEAM_MAP[p.teamId]?.color}30` }}
                    >
                      {AVATAR_MAP[p.avatarId]?.icon}
                    </div>
                    <div className="mt-2 max-w-full truncate text-sm font-extrabold text-white">
                      {p.nickname}
                    </div>
                    <div className="font-mono text-xs font-bold text-cyan-300">{p.score} очк.</div>
                    <div className="mt-2 rounded-full bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                      Ставок: {bets}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= PHASE 7: PODIUM ================= */}
        {snapshot.phase === 'podium' && (
          <PodiumCelebration
            players={snapshot.players}
            teams={snapshot.teams}
            branding={snapshot.branding}
          />
        )}
      </main>

      {/* Subtle Viral Footer Badge */}
      <footer className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          Сделано на <strong className="text-slate-300">ПитСтопе</strong> · {TIMING_PRESETS[snapshot.timingPreset].label}
        </span>
        <span className="font-mono">Комната: {snapshot.code}</span>
      </footer>
    </div>
  );
};
