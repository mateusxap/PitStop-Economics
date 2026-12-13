import crypto from 'node:crypto';
import {
  AVATARS,
  TEAMS,
  TIMING_PRESETS,
  calculateAnswerScore,
  calculateLeadScore,
  type AvatarId,
  type EventAnalytics,
  type EventConfig,
  type ExpertQuestionItem,
  type LeadRecord,
  type LeadSubmissionInput,
  type PlayerState,
  type PublicQuestionView,
  type QuestionItem,
  type RevealSummary,
  type ShowPhase,
  type ShowSnapshot,
  type TeamId,
  type TeamStanding,
  type TimingPresetKey,
  type VoiceCue,
  type VoiceEventKey,
} from '@pitstop/shared';
import { PitStopDatabase } from '../db/database.js';
import { computeAnalytics } from '../services/AnalyticsService.js';
import { buildJoinUrl, detectLanIp } from '../services/NetworkService.js';
import { BOT_SAMPLE_QUESTIONS, pickBotProfiles, type BotProfile } from './BotSimulator.js';

interface RecordedAnswer {
  playerId: string;
  optionId?: string;
  lineIndex?: number;
  answeredAt: number;
  isCorrect: boolean;
}

const VOICE_FALLBACK_TEXT: Record<VoiceEventKey, string> = {
  welcome_lobby: 'Добро пожаловать на шоу ПитСтоп! Сканируйте QR-код и выходите на старт!',
  race_start: 'Гонщики, на старт! Три, два, один — поехали!',
  pitstop_blitz: 'Пит-стоп 1 — Блиц! Быстрые ответы приносят до +50% бонуса за скорость!',
  pitstop_bug: 'Пит-стоп 2 — Найди баг! Тапайте на строку кода с ошибкой!',
  pitstop_team: 'Пит-стоп 3 — Командный штурм! Едут четыре командных болида!',
  five_seconds: 'Осталось пять секунд! Успейте нажать ответ!',
  lead_change: 'Ого! Смена лидера прямо на трассе!',
  streak_hot: 'Огненная серия! Множитель ×1,5 активирован!',
  overtake_big: 'Мощнейший обгон по внешней траектории!',
  team_surge: 'Командный болид рвётся вперёд!',
  finale_start: 'Большой заезд! Очки удваиваются, пора включать бустеры!',
  triple_points: 'Решающий вопрос ×3! Последний шанс ворваться в Топ-5!',
  duel_betting: 'Пятёрка финалистов определена! Остальные делают ставки на чемпиона!',
  duel_start: 'Финишная прямая! Дуэль Топ-5 начинается!',
  winner_podium: 'У нас есть победитель! Открывайте телефоны и забирайте призы!',
};

const ROUND_SUBTITLES: Record<number, string> = {
  1: '3 быстрых вопроса · до +50% за скорость · серия ×1,5',
  2: 'Найдите строку с ошибкой прямо на смартфоне · 150 очков + скорость',
  3: '4 командных болида едут по доле верных ответов команды',
  4: 'Удвоенные (×2) и тройные (×3) очки · активируйте бустеры!',
  5: 'Решающие вопросы Топ-5 в прямом эфире · зал болеет по ставкам!',
};

export type ShowEmitter = {
  onSnapshot: (snapshot: ShowSnapshot) => void;
  onVoice: (cue: VoiceCue) => void;
};

/**
 * Autonomous Show Director State Machine.
 * Drives the entire race show automatically without requiring a live operator or speaker,
 * while still supporting optional manual overrides (pause, skip, add bots, manual mode).
 */
export class ShowDirector {
  private config: EventConfig;
  private readonly db: PitStopDatabase;
  private readonly emitter: ShowEmitter;

  private phase: ShowPhase = 'lobby';
  private paused = false;
  private phaseStartedAt = Date.now();
  private phaseEndsAt: number | null = null;
  private remainingWhenPausedMs: number | null = null;

  private currentQuestionIdx = -1;
  private currentRoundIndex = 0;
  private currentRoundTitle = 'Стартовая решётка';
  private currentRoundSubtitle = 'Сканируйте QR-код, выбирайте болид и команду';

  private players = new Map<string, PlayerState>();
  private tokenToPlayerId = new Map<string, string>();
  private botProfiles = new Map<string, BotProfile>();
  private teamScores: Record<TeamId, number> = { red: 0, blue: 0, green: 0, gold: 0 };
  private teamLastAccuracy: Record<TeamId, number> = { red: 0, blue: 0, green: 0, gold: 0 };

  private currentAnswers = new Map<string, RecordedAnswer>();
  private reveal: RevealSummary | null = null;
  private duelFinalistIds: string[] = [];
  private bettingAlreadyRan = false;
  private expertQuestions: ExpertQuestionItem[] = [];
  private spotlightQuestionId: string | null = null;
  private lastVoiceCue: VoiceCue | null = null;

  private mainTimer: NodeJS.Timeout | null = null;
  private fiveSecTimer: NodeJS.Timeout | null = null;
  private botTimers: NodeJS.Timeout[] = [];
  private customOrigin?: string;

  constructor(config: EventConfig, db: PitStopDatabase, emitter: ShowEmitter) {
    this.config = {
      ...structuredClone(config),
      showSubtitles: config.showSubtitles ?? true,
    };
    this.db = db;
    this.emitter = emitter;
  }

  get eventId(): string {
    return this.config.id;
  }

  get code(): string {
    return this.config.code;
  }

  getConfig(): EventConfig {
    return structuredClone(this.config);
  }

  setOriginHint(origin: string | undefined): void {
    if (origin && !this.customOrigin) {
      this.customOrigin = origin;
    }
  }

  updateConfig(next: EventConfig): void {
    this.config = {
      ...structuredClone(next),
      showSubtitles: next.showSubtitles ?? true,
    };
    this.db.saveEvent(this.config);
    this.broadcastSnapshot();
  }

  // ============================================================
  // PLAYER ACTIONS
  // ============================================================

  joinPlayer(
    rawNickname: string,
    avatarId: AvatarId,
    existingToken?: string,
  ): { player: PlayerState; snapshot: ShowSnapshot } {
    if (existingToken && this.tokenToPlayerId.has(existingToken)) {
      const existing = this.players.get(this.tokenToPlayerId.get(existingToken)!)!;
      existing.connected = true;
      this.broadcastSnapshot();
      return { player: structuredClone(existing), snapshot: this.getSnapshot() };
    }

    const cleanNick = rawNickname.trim().slice(0, 22) || `Гонщик_${this.players.size + 1}`;
    const validAvatar = AVATARS.some((a) => a.id === avatarId) ? avatarId : 'formula';
    const teamId = this.pickBalancedTeam();
    const id = `plr_${crypto.randomUUID().slice(0, 8)}`;
    const sessionToken = crypto.randomUUID();

    const player: PlayerState = {
      id,
      sessionToken,
      nickname: cleanNick,
      avatarId: validAvatar,
      teamId,
      isBot: false,
      connected: true,
      score: 0,
      prevScore: 0,
      rank: this.players.size + 1,
      prevRank: this.players.size + 1,
      streak: 0,
      bestStreak: 0,
      correctCount: 0,
      answeredCount: 0,
      roundsParticipated: [],
      hasBooster: false,
      boosterUsed: false,
      boosterArmed: false,
      askedQuestion: false,
      betTargetPlayerId: null,
      betWon: false,
      leadSubmitted: false,
      lastAnswerCorrect: null,
      lastPointsDelta: 0,
      joinedAt: new Date().toISOString(),
    };

    this.players.set(id, player);
    this.tokenToPlayerId.set(sessionToken, id);
    this.recomputeStandings(false);

    // AUTONOMOUS TRIGGER: when first human joins in lobby with autopilot ON,
    // start the automatic launch countdown and ensure an exciting grid!
    if (this.phase === 'lobby' && this.config.autopilot && !this.phaseEndsAt && !this.paused) {
      const preset = TIMING_PRESETS[this.config.timingPreset];
      if (this.config.autoFillBots) {
        const needed = Math.max(0, this.config.minGridSize - this.players.size);
        if (needed > 0) {
          this.addBotsInternal(needed);
        }
      }
      this.emitVoice('welcome_lobby', 2);
      this.schedulePhaseTransition(preset.lobbyCountdownSec * 1000, () => {
        this.beginCountdown();
      });
    }

    this.broadcastSnapshot();
    return { player: structuredClone(player), snapshot: this.getSnapshot() };
  }

  reconnectPlayer(sessionToken: string): { player: PlayerState; snapshot: ShowSnapshot } | null {
    const pid = this.tokenToPlayerId.get(sessionToken);
    if (!pid) return null;
    const player = this.players.get(pid);
    if (!player) return null;
    player.connected = true;
    this.broadcastSnapshot();
    return { player: structuredClone(player), snapshot: this.getSnapshot() };
  }

  submitAnswer(
    sessionToken: string,
    questionId: string,
    optionId?: string,
    lineIndex?: number,
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'question') {
      return { ok: false, error: 'Приём ответов сейчас закрыт' };
    }
    const q = this.getCurrentQuestion();
    if (!q || q.id !== questionId) {
      return { ok: false, error: 'Вопрос уже сменился' };
    }
    const pid = this.tokenToPlayerId.get(sessionToken);
    if (!pid) return { ok: false, error: 'Игрок не найден' };
    const player = this.players.get(pid);
    if (!player) return { ok: false, error: 'Игрок не найден' };

    // In Top-5 Duel, only finalists answer
    if (q.kind === 'duel' && !this.duelFinalistIds.includes(player.id)) {
      return { ok: false, error: 'В дуэли отвечают только Топ-5 финалистов' };
    }
    if (this.currentAnswers.has(player.id)) {
      return { ok: false, error: 'Ответ уже принят' };
    }

    const isCorrect =
      q.kind === 'find_bug'
        ? lineIndex === q.bugLineIndex
        : Boolean(optionId && optionId === q.correctOptionId);

    this.currentAnswers.set(player.id, {
      playerId: player.id,
      optionId,
      lineIndex,
      answeredAt: Date.now(),
      isCorrect,
    });

    this.broadcastSnapshot();

    // Check if ALL eligible players have answered -> advance briskly (600ms grace)!
    const eligibleCount =
      q.kind === 'duel' ? this.duelFinalistIds.length : this.players.size;
    if (eligibleCount > 0 && this.currentAnswers.size >= eligibleCount && !this.paused) {
      this.clearTimers();
      this.mainTimer = setTimeout(() => this.revealCurrentQuestion(), 650);
    }

    return { ok: true };
  }

  armBooster(sessionToken: string): { ok: boolean; armed: boolean; error?: string } {
    const pid = this.tokenToPlayerId.get(sessionToken);
    const player = pid ? this.players.get(pid) : undefined;
    if (!player) return { ok: false, armed: false, error: 'Игрок не найден' };
    if (!player.hasBooster || player.boosterUsed) {
      return { ok: false, armed: false, error: 'Нет доступного бустера' };
    }
    player.boosterArmed = !player.boosterArmed;
    this.broadcastSnapshot();
    return { ok: true, armed: player.boosterArmed };
  }

  askExpert(
    sessionToken: string,
    rawText: string,
  ): { ok: boolean; boosterGranted: boolean; autoReply: string; error?: string } {
    const pid = this.tokenToPlayerId.get(sessionToken);
    const player = pid ? this.players.get(pid) : undefined;
    if (!player) {
      return { ok: false, boosterGranted: false, autoReply: '', error: 'Игрок не найден' };
    }
    const text = rawText.trim().slice(0, 260);
    if (text.length < 3) {
      return { ok: false, boosterGranted: false, autoReply: '', error: 'Введите вопрос (от 3 символов)' };
    }

    const item: ExpertQuestionItem = {
      id: `exp_${crypto.randomUUID().slice(0, 8)}`,
      playerId: player.id,
      nickname: player.nickname,
      teamId: player.teamId,
      text,
      createdAt: new Date().toISOString(),
      spotlighted: false,
    };
    this.expertQuestions.unshift(item);

    let boosterGranted = false;
    if (!player.askedQuestion) {
      player.askedQuestion = true;
      player.hasBooster = true;
      boosterGranted = true;
    }

    this.broadcastSnapshot();
    const autoReply = boosterGranted
      ? `Вопрос передан команде «${this.config.branding.companyName}» — ответ придёт вместе с итогами шоу. Вам начислен Бустер ×2 на финал!`
      : `Спасибо! Дополнительный вопрос также передан команде «${this.config.branding.companyName}».`;

    return { ok: true, boosterGranted, autoReply };
  }

  placeBet(
    sessionToken: string,
    targetPlayerId: string,
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'betting') {
      return { ok: false, error: 'Приём ставок уже закрыт' };
    }
    const pid = this.tokenToPlayerId.get(sessionToken);
    const player = pid ? this.players.get(pid) : undefined;
    if (!player) return { ok: false, error: 'Игрок не найден' };
    if (this.duelFinalistIds.includes(player.id)) {
      return { ok: false, error: 'Финалисты Топ-5 участвуют в дуэли сами' };
    }
    if (!this.duelFinalistIds.includes(targetPlayerId)) {
      return { ok: false, error: 'Выберите участника из Топ-5' };
    }
    player.betTargetPlayerId = targetPlayerId;
    this.broadcastSnapshot();
    return { ok: true };
  }

  submitLead(
    sessionToken: string,
    input: LeadSubmissionInput,
  ): { ok: boolean; lead?: LeadRecord; error?: string } {
    const pid = this.tokenToPlayerId.get(sessionToken);
    const player = pid ? this.players.get(pid) : undefined;
    if (!player) return { ok: false, error: 'Игрок не найден' };
    if (!input.consentPd) {
      return { ok: false, error: 'Необходимо согласие на обработку персональных данных (152-ФЗ)' };
    }
    const name = input.name.trim().slice(0, 80);
    const contact = input.contact.trim().slice(0, 120);
    if (name.length < 2 || contact.length < 3) {
      return { ok: false, error: 'Укажите имя и контакт (Telegram или Email)' };
    }

    const totalRounds = new Set(this.config.questions.map((q) => q.roundIndex)).size;
    const { engagementIndex, segment } = calculateLeadScore({
      roundsParticipated: player.roundsParticipated.length,
      totalRounds,
      askedQuestion: player.askedQuestion,
      interests: input.interests,
      consentMarketing: Boolean(input.consentMarketing),
      correctCount: player.correctCount,
      answeredCount: player.answeredCount,
    });

    const lead: LeadRecord = {
      id: `lead_${crypto.randomUUID().slice(0, 8)}`,
      eventId: this.config.id,
      playerId: player.id,
      nickname: player.nickname,
      isBot: player.isBot,
      name,
      contact,
      interests: input.interests,
      consentPd: true,
      consentMarketing: Boolean(input.consentMarketing),
      npsScore:
        typeof input.npsScore === 'number' && input.npsScore >= 0 && input.npsScore <= 10
          ? input.npsScore
          : null,
      gameScore: player.score,
      rank: player.rank,
      correctCount: player.correctCount,
      answeredCount: player.answeredCount,
      roundsParticipated: player.roundsParticipated.length,
      askedQuestion: player.askedQuestion,
      engagementIndex,
      segment,
      createdAt: new Date().toISOString(),
    };

    this.db.upsertLead(lead);
    player.leadSubmitted = true;
    this.broadcastSnapshot();
    return { ok: true, lead };
  }

  // ============================================================
  // DIRECTOR / OPERATOR CONTROLS
  // ============================================================

  startNow(): void {
    if (this.phase === 'lobby') {
      if (this.config.autoFillBots && this.players.size < this.config.minGridSize) {
        this.addBotsInternal(this.config.minGridSize - this.players.size);
      }
      this.beginCountdown();
    } else if (this.phase === 'podium') {
      this.resetShow(true);
      this.beginCountdown();
    }
  }

  toggleAutopilot(autopilot: boolean): void {
    this.config.autopilot = autopilot;
    this.db.saveEvent(this.config);
    if (autopilot && !this.paused && !this.mainTimer && this.phase !== 'lobby' && this.phase !== 'podium') {
      this.nextStep();
    } else {
      this.broadcastSnapshot();
    }
  }

  toggleSubtitles(showSubtitles: boolean): void {
    this.config.showSubtitles = showSubtitles;
    this.db.saveEvent(this.config);
    this.broadcastSnapshot();
  }

  togglePause(): void {
    if (this.phase === 'lobby' && !this.phaseEndsAt) return;
    if (!this.paused) {
      this.paused = true;
      this.remainingWhenPausedMs = this.phaseEndsAt
        ? Math.max(1000, this.phaseEndsAt - Date.now())
        : null;
      this.clearTimers();
      this.phaseEndsAt = null;
      this.broadcastSnapshot();
    } else {
      this.paused = false;
      const ms = this.remainingWhenPausedMs ?? 4000;
      this.remainingWhenPausedMs = null;
      this.resumeCurrentPhaseTimer(ms);
      this.broadcastSnapshot();
    }
  }

  nextStep(): void {
    this.paused = false;
    this.remainingWhenPausedMs = null;
    this.clearTimers();

    switch (this.phase) {
      case 'lobby':
        this.startNow();
        break;
      case 'countdown':
        this.advanceToNextQuestion();
        break;
      case 'stage_intro':
        this.startQuestionPhase();
        break;
      case 'question':
        this.revealCurrentQuestion();
        break;
      case 'reveal':
        this.advanceToNextQuestion();
        break;
      case 'betting':
        this.startDuelAfterBetting();
        break;
      case 'podium':
        this.resetShow(false);
        break;
    }
  }

  addBots(count: number): number {
    const safeCount = Math.max(1, Math.min(30, count));
    const added = this.addBotsInternal(safeCount);
    this.broadcastSnapshot();
    return added;
  }

  setTimingPreset(preset: TimingPresetKey): void {
    if (!(preset in TIMING_PRESETS)) return;
    this.config.timingPreset = preset;
    this.db.saveEvent(this.config);
    this.broadcastSnapshot();
  }

  spotlightQuestion(questionId: string | null): void {
    this.spotlightQuestionId = questionId;
    for (const q of this.expertQuestions) {
      q.spotlighted = q.id === questionId;
    }
    this.broadcastSnapshot();
  }

  resetShow(keepHumans = false): void {
    this.clearTimers();
    this.paused = false;
    this.remainingWhenPausedMs = null;
    this.phase = 'lobby';
    this.phaseStartedAt = Date.now();
    this.phaseEndsAt = null;
    this.currentQuestionIdx = -1;
    this.currentRoundIndex = 0;
    this.currentRoundTitle = 'Стартовая решётка';
    this.currentRoundSubtitle = 'Сканируйте QR-код, выбирайте болид и команду';
    this.currentAnswers.clear();
    this.reveal = null;
    this.duelFinalistIds = [];
    this.bettingAlreadyRan = false;
    this.spotlightQuestionId = null;
    this.teamScores = { red: 0, blue: 0, green: 0, gold: 0 };
    this.teamLastAccuracy = { red: 0, blue: 0, green: 0, gold: 0 };

    if (keepHumans) {
      for (const [id, p] of this.players.entries()) {
        if (p.isBot) {
          this.players.delete(id);
          this.tokenToPlayerId.delete(p.sessionToken);
          this.botProfiles.delete(id);
        } else {
          p.score = 0;
          p.prevScore = 0;
          p.streak = 0;
          p.bestStreak = 0;
          p.correctCount = 0;
          p.answeredCount = 0;
          p.roundsParticipated = [];
          p.hasBooster = false;
          p.boosterUsed = false;
          p.boosterArmed = false;
          p.askedQuestion = false;
          p.betTargetPlayerId = null;
          p.betWon = false;
          p.leadSubmitted = false;
          p.lastAnswerCorrect = null;
          p.lastPointsDelta = 0;
        }
      }
      this.recomputeStandings(false);
    } else {
      this.players.clear();
      this.tokenToPlayerId.clear();
      this.botProfiles.clear();
      this.expertQuestions = [];
    }

    this.broadcastSnapshot();
  }

  getAnalytics(): EventAnalytics {
    const leads = this.db.listLeads(this.config.id);
    const sortedPlayers = this.getSortedPlayers();
    return computeAnalytics(
      this.config.id,
      sortedPlayers,
      leads,
      this.expertQuestions.length,
    );
  }

  getSnapshot(): ShowSnapshot {
    const sortedPlayers = this.getSortedPlayers();
    const teams = this.getSortedTeams();
    const q = this.getCurrentQuestion();
    const publicQuestion: PublicQuestionView | null = q
      ? {
          id: q.id,
          roundIndex: q.roundIndex,
          roundTitle: q.roundTitle,
          kind: q.kind,
          prompt: q.prompt,
          options: q.options,
          codeLanguage: q.codeLanguage,
          codeLines: q.codeLines,
          basePoints: q.basePoints,
          multiplier: q.multiplier,
          questionNumber: this.currentQuestionIdx + 1,
          totalQuestions: this.config.questions.length,
        }
      : null;

    const betCounts: Record<string, number> = {};
    for (const fid of this.duelFinalistIds) betCounts[fid] = 0;
    for (const p of this.players.values()) {
      if (p.betTargetPlayerId && p.betTargetPlayerId in betCounts) {
        betCounts[p.betTargetPlayerId] += 1;
      }
    }

    const spotlightQuestion =
      this.expertQuestions.find((e) => e.id === this.spotlightQuestionId) ?? null;

    return {
      eventId: this.config.id,
      code: this.config.code,
      branding: this.config.branding,
      phase: this.phase,
      autopilot: this.config.autopilot,
      autoFillBots: this.config.autoFillBots,
      showSubtitles: this.config.showSubtitles ?? true,
      paused: this.paused,
      timingPreset: this.config.timingPreset,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      serverNow: Date.now(),
      currentRoundIndex: this.currentRoundIndex,
      currentRoundTitle: this.currentRoundTitle,
      currentRoundSubtitle: this.currentRoundSubtitle,
      currentQuestion: publicQuestion,
      reveal: this.reveal,
      players: sortedPlayers,
      teams,
      duelFinalistIds: this.duelFinalistIds,
      betCounts,
      answeredPlayerIds: Array.from(this.currentAnswers.keys()),
      expertQuestions: this.expertQuestions.slice(0, 20),
      spotlightQuestion,
      lastVoiceCue: this.lastVoiceCue,
      joinUrl: buildJoinUrl(this.config.code, this.customOrigin),
      lanIp: detectLanIp(),
    };
  }

  dispose(): void {
    this.clearTimers();
  }

  // ============================================================
  // AUTONOMOUS STATE MACHINE TRANSITIONS
  // ============================================================

  private beginCountdown(): void {
    this.clearTimers();
    this.phase = 'countdown';
    this.currentQuestionIdx = -1;
    this.currentRoundIndex = 0;
    this.currentRoundTitle = 'Старт гонки!';
    this.currentRoundSubtitle = 'Приготовьте смартфоны — светофор вот-вот погаснет';
    this.reveal = null;
    this.bettingAlreadyRan = false;
    this.duelFinalistIds = [];

    this.emitVoice('race_start', 10);
    this.schedulePhaseTransition(3800, () => {
      this.advanceToNextQuestion();
    });
    this.broadcastSnapshot();
  }

  private advanceToNextQuestion(): void {
    this.clearTimers();
    const nextIdx = this.currentQuestionIdx + 1;
    if (nextIdx >= this.config.questions.length) {
      this.enterPodium();
      return;
    }

    const nextQ = this.config.questions[nextIdx];

    // Before the first Top-5 Duel question, run the Betting phase!
    if (nextQ.kind === 'duel' && !this.bettingAlreadyRan) {
      this.bettingAlreadyRan = true;
      this.enterBettingPhase();
      return;
    }

    const isNewRound = nextQ.roundIndex !== this.currentRoundIndex;
    this.currentQuestionIdx = nextIdx;
    this.currentRoundIndex = nextQ.roundIndex;
    this.currentRoundTitle = nextQ.roundTitle;
    this.currentRoundSubtitle = ROUND_SUBTITLES[nextQ.roundIndex] ?? '';
    this.reveal = null;

    if (isNewRound) {
      this.phase = 'stage_intro';
      const voiceKey = this.voiceForRound(nextQ);
      this.emitVoice(voiceKey, 8);
      const introMs = TIMING_PRESETS[this.config.timingPreset].introSec * 1000;
      if (this.config.autopilot) {
        this.schedulePhaseTransition(introMs, () => this.startQuestionPhase());
      } else {
        this.phaseStartedAt = Date.now();
        this.phaseEndsAt = null;
      }
      this.broadcastSnapshot();
    } else {
      this.startQuestionPhase();
    }
  }

  private enterBettingPhase(): void {
    this.clearTimers();
    this.phase = 'betting';
    this.currentRoundIndex = 5;
    this.currentRoundTitle = 'Финишная прямая · Ставки на чемпиона!';
    this.currentRoundSubtitle = 'Топ-5 выходят в дуэль — остальные ставят на победителя';
    this.reveal = null;

    const top5 = this.getSortedPlayers().slice(0, 5);
    this.duelFinalistIds = top5.map((p) => p.id);

    this.emitVoice('duel_betting', 9);
    const betMs = TIMING_PRESETS[this.config.timingPreset].bettingSec * 1000;
    this.scheduleBotBets(betMs);

    if (this.config.autopilot) {
      this.schedulePhaseTransition(betMs, () => this.startDuelAfterBetting());
    } else {
      this.phaseStartedAt = Date.now();
      this.phaseEndsAt = null;
    }
    this.broadcastSnapshot();
  }

  private startDuelAfterBetting(): void {
    this.clearTimers();
    this.currentQuestionIdx += 1;
    const duelQ = this.getCurrentQuestion();
    if (!duelQ) {
      this.enterPodium();
      return;
    }
    this.currentRoundIndex = duelQ.roundIndex;
    this.currentRoundTitle = duelQ.roundTitle;
    this.currentRoundSubtitle = ROUND_SUBTITLES[5];
    this.phase = 'stage_intro';
    this.emitVoice('duel_start', 9);

    const introMs = TIMING_PRESETS[this.config.timingPreset].introSec * 1000;
    if (this.config.autopilot) {
      this.schedulePhaseTransition(introMs, () => this.startQuestionPhase());
    } else {
      this.phaseStartedAt = Date.now();
      this.phaseEndsAt = null;
    }
    this.broadcastSnapshot();
  }

  private startQuestionPhase(): void {
    this.clearTimers();
    const q = this.getCurrentQuestion();
    if (!q) {
      this.enterPodium();
      return;
    }

    this.phase = 'question';
    this.currentAnswers.clear();
    this.reveal = null;

    const preset = TIMING_PRESETS[this.config.timingPreset];
    const durationSec =
      q.durationSec ??
      (q.kind === 'find_bug' ? preset.codeQuestionSec : preset.questionSec);
    const durationMs = durationSec * 1000;

    this.schedulePhaseTransition(durationMs, () => this.revealCurrentQuestion());

    // 5-second warning voice cue
    if (durationMs > 6500) {
      this.fiveSecTimer = setTimeout(() => {
        if (this.phase === 'question' && !this.paused) {
          this.emitVoice('five_seconds', 5);
        }
      }, durationMs - 5200);
    }

    this.scheduleBotAnswers(q, durationMs);
    this.broadcastSnapshot();
  }

  private revealCurrentQuestion(): void {
    this.clearTimers();
    const q = this.getCurrentQuestion();
    if (!q) return;

    const prevLeaderId = this.getSortedPlayers()[0]?.id ?? null;
    const durationMs = Math.max(1000, (this.phaseEndsAt ?? Date.now()) - this.phaseStartedAt);

    // Snapshot previous ranks & scores for smooth track animations
    for (const p of this.players.values()) {
      p.prevScore = p.score;
      p.prevRank = p.rank;
      p.lastAnswerCorrect = null;
      p.lastPointsDelta = 0;
    }

    const optionCounts: Record<string, number> = {};
    if (q.options) {
      for (const opt of q.options) optionCounts[opt.id] = 0;
    } else if (q.codeLines) {
      for (let i = 0; i < q.codeLines.length; i++) optionCounts[String(i)] = 0;
    }

    let totalAnswers = 0;
    let correctAnswers = 0;
    const hotStreakNicknames: string[] = [];

    // Team Storm: track accuracy per team first
    const teamAttemptCounts: Record<TeamId, { total: number; correct: number }> = {
      red: { total: 0, correct: 0 },
      blue: { total: 0, correct: 0 },
      green: { total: 0, correct: 0 },
      gold: { total: 0, correct: 0 },
    };

    for (const ans of this.currentAnswers.values()) {
      const player = this.players.get(ans.playerId);
      if (!player) continue;
      totalAnswers += 1;
      if (ans.isCorrect) correctAnswers += 1;

      const bucketKey = q.kind === 'find_bug' ? String(ans.lineIndex ?? -1) : (ans.optionId ?? '');
      if (bucketKey in optionCounts) {
        optionCounts[bucketKey] += 1;
      }

      if (!player.roundsParticipated.includes(q.roundIndex)) {
        player.roundsParticipated.push(q.roundIndex);
      }
      player.answeredCount += 1;
      teamAttemptCounts[player.teamId].total += 1;
      if (ans.isCorrect) {
        player.correctCount += 1;
        teamAttemptCounts[player.teamId].correct += 1;
      }

      if (q.kind !== 'team_storm') {
        const elapsed = Math.max(0, ans.answeredAt - this.phaseStartedAt);
        const remaining = Math.max(0, durationMs - elapsed);
        const boosterActive = player.boosterArmed && q.roundIndex >= 4;
        if (boosterActive) {
          player.boosterUsed = true;
          player.boosterArmed = false;
        }

        const scored = calculateAnswerScore({
          isCorrect: ans.isCorrect,
          basePoints: q.basePoints,
          speedBonusMax: Math.round(q.basePoints * 0.5),
          timeRemainingMs: remaining,
          durationMs,
          streakBefore: player.streak,
          multiplier: q.multiplier,
          boosterActive,
        });

        player.score += scored.pointsAwarded;
        player.lastPointsDelta = scored.pointsAwarded;
        player.lastAnswerCorrect = ans.isCorrect;
        player.streak = scored.newStreak;
        if (player.streak > player.bestStreak) player.bestStreak = player.streak;
        if (ans.isCorrect && player.streak === 3) {
          hotStreakNicknames.push(player.nickname);
        }
        this.teamScores[player.teamId] += scored.pointsAwarded;
      }
    }

    // Team Storm scoring: every team member gets points proportional to team's accuracy share!
    let teamRoundPct: Record<TeamId, number> | undefined;
    if (q.kind === 'team_storm') {
      teamRoundPct = { red: 0, blue: 0, green: 0, gold: 0 };
      for (const t of TEAMS) {
        const members = Array.from(this.players.values()).filter((p) => p.teamId === t.id);
        const denom = Math.max(1, members.length);
        const share = teamAttemptCounts[t.id].correct / denom;
        const pct = Math.round(share * 100);
        teamRoundPct[t.id] = pct;
        this.teamLastAccuracy[t.id] = pct;

        const teamDelta = Math.round(q.basePoints * (0.3 + share * 1.4));
        this.teamScores[t.id] += teamDelta * Math.max(1, Math.min(4, members.length));
        for (const m of members) {
          const ans = this.currentAnswers.get(m.id);
          m.score += teamDelta;
          m.lastPointsDelta = teamDelta;
          m.lastAnswerCorrect = ans ? ans.isCorrect : false;
        }
      }
    } else {
      // Reset streak for players who did not answer (non-duel)
      for (const p of this.players.values()) {
        if (q.kind === 'duel' && !this.duelFinalistIds.includes(p.id)) continue;
        if (!this.currentAnswers.has(p.id)) {
          p.streak = 0;
          p.lastAnswerCorrect = false;
        }
      }
    }

    this.recomputeStandings(true);

    // Compute drama signals for announcer!
    const sorted = this.getSortedPlayers();
    const newLeader = sorted[0] ?? null;
    const leaderChanged = Boolean(prevLeaderId && newLeader && newLeader.id !== prevLeaderId);

    let biggestClimber: PlayerState | null = null;
    let biggestClimberDelta = 0;
    for (const p of sorted) {
      const gain = p.prevRank - p.rank;
      if (gain > biggestClimberDelta) {
        biggestClimberDelta = gain;
        biggestClimber = p;
      }
    }

    this.reveal = {
      questionId: q.id,
      correctOptionId: q.correctOptionId,
      bugLineIndex: q.bugLineIndex,
      explanation: q.explanation,
      totalAnswers,
      correctAnswers,
      accuracyPct: totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0,
      optionCounts,
      leaderChanged,
      newLeaderNickname: leaderChanged && newLeader ? newLeader.nickname : null,
      biggestClimberNickname: biggestClimber ? biggestClimber.nickname : null,
      biggestClimberDelta,
      hotStreakNicknames,
      teamRoundPct,
    };

    this.phase = 'reveal';

    // Pick highest-drama announcer cue!
    if (leaderChanged) {
      this.emitVoice('lead_change', 9);
    } else if (q.kind === 'team_storm') {
      this.emitVoice('team_surge', 7);
    } else if (hotStreakNicknames.length > 0) {
      this.emitVoice('streak_hot', 7);
    } else if (biggestClimberDelta >= 3) {
      this.emitVoice('overtake_big', 6);
    }

    const revealMs = TIMING_PRESETS[this.config.timingPreset].revealSec * 1000;
    if (this.config.autopilot) {
      this.schedulePhaseTransition(revealMs, () => this.advanceToNextQuestion());
    } else {
      this.phaseStartedAt = Date.now();
      this.phaseEndsAt = null;
    }

    this.broadcastSnapshot();
  }

  private enterPodium(): void {
    this.clearTimers();
    this.phase = 'podium';
    this.currentRoundTitle = 'Пьедестал чемпионов!';
    this.currentRoundSubtitle = 'Поздравляем победителей! Откройте смартфон, чтобы забрать приз';

    // Settle Top-5 Duel bets!
    const championId = this.getSortedPlayers()[0]?.id ?? null;
    if (championId) {
      for (const p of this.players.values()) {
        if (p.betTargetPlayerId && p.betTargetPlayerId === championId) {
          p.betWon = true;
          p.score += 150;
          p.lastPointsDelta = 150;
          this.teamScores[p.teamId] += 150;
        }
      }
      this.recomputeStandings(false);
    }

    this.emitVoice('winner_podium', 10);
    this.scheduleBotLeads();

    const resetSec = TIMING_PRESETS[this.config.timingPreset].podiumAutoResetSec;
    if (this.config.autopilot && resetSec > 0) {
      this.schedulePhaseTransition(resetSec * 1000, () => {
        this.resetShow(false);
      });
    } else {
      this.phaseStartedAt = Date.now();
      this.phaseEndsAt = null;
    }

    this.broadcastSnapshot();
  }

  // ============================================================
  // BOT SIMULATION & HELPERS
  // ============================================================

  private addBotsInternal(count: number): number {
    const existingNicks = new Set(
      Array.from(this.players.values()).map((p) => p.nickname.toLowerCase()),
    );
    const profiles = pickBotProfiles(count, existingNicks);

    for (const prof of profiles) {
      const id = `bot_${crypto.randomUUID().slice(0, 8)}`;
      const sessionToken = `bot_tok_${crypto.randomUUID()}`;
      const teamId = this.pickBalancedTeam();
      const player: PlayerState = {
        id,
        sessionToken,
        nickname: prof.nickname,
        avatarId: prof.avatarId,
        teamId,
        isBot: true,
        connected: true,
        score: 0,
        prevScore: 0,
        rank: this.players.size + 1,
        prevRank: this.players.size + 1,
        streak: 0,
        bestStreak: 0,
        correctCount: 0,
        answeredCount: 0,
        roundsParticipated: [],
        hasBooster: false,
        boosterUsed: false,
        boosterArmed: false,
        askedQuestion: false,
        betTargetPlayerId: null,
        betWon: false,
        leadSubmitted: false,
        lastAnswerCorrect: null,
        lastPointsDelta: 0,
        joinedAt: new Date().toISOString(),
      };
      this.players.set(id, player);
      this.tokenToPlayerId.set(sessionToken, id);
      this.botProfiles.set(id, prof);
    }

    this.recomputeStandings(false);
    return profiles.length;
  }

  private scheduleBotAnswers(q: QuestionItem, durationMs: number): void {
    for (const [botId, prof] of this.botProfiles.entries()) {
      const player = this.players.get(botId);
      if (!player) continue;
      if (q.kind === 'duel' && !this.duelFinalistIds.includes(botId)) continue;

      // Occasional bot submits an autonomous "question to company" during Pit-Stop 2/3
      if (q.roundIndex === 2 && prof.asksQuestion && !player.askedQuestion && Math.random() < 0.6) {
        const sample =
          BOT_SAMPLE_QUESTIONS[Math.floor(Math.random() * BOT_SAMPLE_QUESTIONS.length)];
        this.askExpert(player.sessionToken, sample);
      }
      // Bots arm their booster on Finale x3
      if (q.multiplier >= 2 && player.hasBooster && !player.boosterUsed && !player.boosterArmed) {
        player.boosterArmed = true;
      }

      const ratio =
        prof.minDelayRatio + Math.random() * (prof.maxDelayRatio - prof.minDelayRatio);
      const delayMs = Math.max(800, Math.min(durationMs - 700, Math.round(durationMs * ratio)));

      const timer = setTimeout(() => {
        if (this.phase !== 'question' || this.paused) return;
        const willBeCorrect = Math.random() < prof.accuracy;
        if (q.kind === 'find_bug' && q.codeLines) {
          let lineIdx = q.bugLineIndex ?? 0;
          if (!willBeCorrect) {
            const wrong = q.codeLines
              .map((_, i) => i)
              .filter((i) => i !== q.bugLineIndex);
            lineIdx = wrong[Math.floor(Math.random() * wrong.length)] ?? 0;
          }
          this.submitAnswer(player.sessionToken, q.id, undefined, lineIdx);
        } else if (q.options) {
          let optId = q.correctOptionId ?? q.options[0].id;
          if (!willBeCorrect) {
            const wrong = q.options.filter((o) => o.id !== q.correctOptionId);
            optId = wrong[Math.floor(Math.random() * wrong.length)]?.id ?? optId;
          }
          this.submitAnswer(player.sessionToken, q.id, optId);
        }
      }, delayMs);

      this.botTimers.push(timer);
    }
  }

  private scheduleBotBets(betDurationMs: number): void {
    if (this.duelFinalistIds.length === 0) return;
    for (const [botId] of this.botProfiles.entries()) {
      if (this.duelFinalistIds.includes(botId)) continue;
      const player = this.players.get(botId);
      if (!player) continue;
      const delay = 800 + Math.round(Math.random() * Math.max(1500, betDurationMs - 2000));
      const timer = setTimeout(() => {
        if (this.phase !== 'betting' || this.paused) return;
        // Favor top-2 slightly more than rank 3-5
        const pickIdx = Math.random() < 0.55
          ? Math.floor(Math.random() * Math.min(2, this.duelFinalistIds.length))
          : Math.floor(Math.random() * this.duelFinalistIds.length);
        this.placeBet(player.sessionToken, this.duelFinalistIds[pickIdx]);
      }, delay);
      this.botTimers.push(timer);
    }
  }

  private scheduleBotLeads(): void {
    for (const [botId, prof] of this.botProfiles.entries()) {
      if (!prof.leavesLead) continue;
      const player = this.players.get(botId);
      if (!player || player.leadSubmitted) continue;
      const delay = 1500 + Math.round(Math.random() * 5500);
      const timer = setTimeout(() => {
        if (this.phase !== 'podium') return;
        this.submitLead(player.sessionToken, {
          name: prof.realName,
          contact: prof.contact,
          interests: prof.interests,
          consentPd: true,
          consentMarketing: prof.marketingConsent,
          npsScore: 8 + Math.floor(Math.random() * 3), // 8..10
        });
      }, delay);
      this.botTimers.push(timer);
    }
  }

  private pickBalancedTeam(): TeamId {
    const counts: Record<TeamId, number> = { red: 0, blue: 0, green: 0, gold: 0 };
    for (const p of this.players.values()) {
      counts[p.teamId] += 1;
    }
    let best: TeamId = 'red';
    let min = Infinity;
    for (const t of TEAMS) {
      if (counts[t.id] < min) {
        min = counts[t.id];
        best = t.id;
      }
    }
    return best;
  }

  private recomputeStandings(preservePrevRank: boolean): void {
    const sorted = this.getSortedPlayers();
    sorted.forEach((p, idx) => {
      if (!preservePrevRank) {
        p.prevRank = idx + 1;
      }
      p.rank = idx + 1;
    });
  }

  private getSortedPlayers(): PlayerState[] {
    return Array.from(this.players.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      return a.joinedAt.localeCompare(b.joinedAt);
    });
  }

  private getSortedTeams(): TeamStanding[] {
    const counts: Record<TeamId, number> = { red: 0, blue: 0, green: 0, gold: 0 };
    for (const p of this.players.values()) counts[p.teamId] += 1;

    const list: TeamStanding[] = TEAMS.map((t) => ({
      teamId: t.id,
      name: t.name,
      color: t.color,
      score: this.teamScores[t.id],
      memberCount: counts[t.id],
      lastAccuracyPct: this.teamLastAccuracy[t.id],
      rank: 1,
    })).sort((a, b) => b.score - a.score);

    list.forEach((t, i) => {
      t.rank = i + 1;
    });
    return list;
  }

  private getCurrentQuestion(): QuestionItem | null {
    if (this.currentQuestionIdx < 0 || this.currentQuestionIdx >= this.config.questions.length) {
      return null;
    }
    return this.config.questions[this.currentQuestionIdx];
  }

  private voiceForRound(q: QuestionItem): VoiceEventKey {
    switch (q.kind) {
      case 'blitz':
        return 'pitstop_blitz';
      case 'find_bug':
        return 'pitstop_bug';
      case 'team_storm':
        return 'pitstop_team';
      case 'finale':
        return 'finale_start';
      case 'duel':
        return 'duel_start';
    }
  }

  private emitVoice(event: VoiceEventKey, priority: number): void {
    const cue: VoiceCue = {
      id: `vc_${crypto.randomUUID().slice(0, 8)}`,
      event,
      text: VOICE_FALLBACK_TEXT[event],
      priority,
      timestamp: Date.now(),
    };
    this.lastVoiceCue = cue;
    this.emitter.onVoice(cue);
  }

  private schedulePhaseTransition(durationMs: number, cb: () => void): void {
    this.phaseStartedAt = Date.now();
    this.phaseEndsAt = this.phaseStartedAt + durationMs;
    this.mainTimer = setTimeout(cb, durationMs);
  }

  private resumeCurrentPhaseTimer(remainingMs: number): void {
    switch (this.phase) {
      case 'lobby':
        this.schedulePhaseTransition(remainingMs, () => this.beginCountdown());
        break;
      case 'countdown':
        this.schedulePhaseTransition(remainingMs, () => this.advanceToNextQuestion());
        break;
      case 'stage_intro':
        this.schedulePhaseTransition(remainingMs, () => this.startQuestionPhase());
        break;
      case 'question':
        this.schedulePhaseTransition(remainingMs, () => this.revealCurrentQuestion());
        break;
      case 'reveal':
        this.schedulePhaseTransition(remainingMs, () => this.advanceToNextQuestion());
        break;
      case 'betting':
        this.schedulePhaseTransition(remainingMs, () => this.startDuelAfterBetting());
        break;
      case 'podium': {
        const resetSec = TIMING_PRESETS[this.config.timingPreset].podiumAutoResetSec;
        if (resetSec > 0) {
          this.schedulePhaseTransition(remainingMs, () => this.resetShow(false));
        }
        break;
      }
    }
  }

  private clearTimers(): void {
    if (this.mainTimer) {
      clearTimeout(this.mainTimer);
      this.mainTimer = null;
    }
    if (this.fiveSecTimer) {
      clearTimeout(this.fiveSecTimer);
      this.fiveSecTimer = null;
    }
    for (const t of this.botTimers) {
      clearTimeout(t);
    }
    this.botTimers = [];
  }

  private broadcastSnapshot(): void {
    this.emitter.onSnapshot(this.getSnapshot());
  }
}
