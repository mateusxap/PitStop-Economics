import type { AvatarId, TeamId, TimingPresetKey, VoiceEventKey } from './constants.js';

export type QuestionKind = 'blitz' | 'find_bug' | 'team_storm' | 'finale' | 'duel';

export type ShowPhase =
  | 'lobby'
  | 'countdown'
  | 'stage_intro'
  | 'question'
  | 'reveal'
  | 'betting'
  | 'podium';

export interface QuestionOption {
  id: string;
  label: string;
}

export interface QuestionItem {
  id: string;
  roundIndex: number; // 1=Blitz, 2=FindBug, 3=TeamStorm, 4=Finale, 5=Top5Duel
  roundTitle: string;
  kind: QuestionKind;
  prompt: string;
  options?: QuestionOption[];       // for blitz / team_storm / finale / duel
  correctOptionId?: string;
  codeLanguage?: string;            // for find_bug
  codeLines?: string[];             // 1-indexed line array for find_bug
  bugLineIndex?: number;            // 0-based index of buggy line
  explanation: string;
  basePoints: number;               // 100 for blitz, 150 for find_bug, etc.
  multiplier: number;               // 1, 2, or 3
  durationSec?: number;
}

export interface EventBranding {
  companyName: string;
  eventTitle: string;
  accentColor: string;              // hex e.g. #06B6D4
  secondaryColor: string;           // hex e.g. #3B82F6
  prizeTitle: string;
  prizeDescription: string;
  logoText: string;                 // short monogram e.g. "ТЛ"
}

export interface EventConfig {
  id: string;
  code: string;                     // room code e.g. PITSTOP
  branding: EventBranding;
  autopilot: boolean;               // true by default — fully autonomous!
  autoFillBots: boolean;            // auto-adds virtual rivals so 1+ human always gets a full race
  showSubtitles: boolean;           // show top announcer caption bar on Stage screen
  minGridSize: number;              // e.g. 10 racers on track
  timingPreset: TimingPresetKey;
  questions: QuestionItem[];
  createdAt: string;
}

export interface PlayerState {
  id: string;
  sessionToken: string;
  nickname: string;
  avatarId: AvatarId;
  teamId: TeamId;
  isBot: boolean;
  connected: boolean;
  score: number;
  prevScore: number;
  rank: number;
  prevRank: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  answeredCount: number;
  roundsParticipated: number[];
  hasBooster: boolean;              // earned by asking a question to company
  boosterUsed: boolean;
  boosterArmed: boolean;            // player armed booster for current finale question
  askedQuestion: boolean;
  betTargetPlayerId: string | null;
  betWon: boolean;
  leadSubmitted: boolean;
  lastAnswerCorrect: boolean | null;
  lastPointsDelta: number;
  joinedAt: string;
}

export interface TeamStanding {
  teamId: TeamId;
  name: string;
  color: string;
  score: number;
  memberCount: number;
  lastAccuracyPct: number;          // for team_storm visual drive
  rank: number;
}

export interface ExpertQuestionItem {
  id: string;
  playerId: string;
  nickname: string;
  teamId: TeamId;
  text: string;
  createdAt: string;
  spotlighted: boolean;
}

export interface VoiceCue {
  id: string;
  event: VoiceEventKey;
  text: string;
  priority: number;
  timestamp: number;
}

export interface RevealSummary {
  questionId: string;
  correctOptionId?: string;
  bugLineIndex?: number;
  explanation: string;
  totalAnswers: number;
  correctAnswers: number;
  accuracyPct: number;
  optionCounts: Record<string, number>;
  leaderChanged: boolean;
  newLeaderNickname: string | null;
  biggestClimberNickname: string | null;
  biggestClimberDelta: number;
  hotStreakNicknames: string[];
  teamRoundPct?: Record<TeamId, number>;
}

export interface PublicQuestionView {
  id: string;
  roundIndex: number;
  roundTitle: string;
  kind: QuestionKind;
  prompt: string;
  options?: QuestionOption[];
  codeLanguage?: string;
  codeLines?: string[];
  basePoints: number;
  multiplier: number;
  questionNumber: number;
  totalQuestions: number;
}

export interface ShowSnapshot {
  eventId: string;
  code: string;
  branding: EventBranding;
  phase: ShowPhase;
  autopilot: boolean;
  autoFillBots: boolean;
  showSubtitles: boolean;
  paused: boolean;
  timingPreset: TimingPresetKey;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  serverNow: number;
  currentRoundIndex: number;
  currentRoundTitle: string;
  currentRoundSubtitle: string;
  currentQuestion: PublicQuestionView | null;
  reveal: RevealSummary | null;
  players: PlayerState[];           // sorted by rank asc
  teams: TeamStanding[];            // sorted by rank asc
  duelFinalistIds: string[];        // top 5 player IDs for duel
  betCounts: Record<string, number>;
  answeredPlayerIds: string[];
  expertQuestions: ExpertQuestionItem[];
  spotlightQuestion: ExpertQuestionItem | null;
  lastVoiceCue: VoiceCue | null;
  joinUrl: string;
  lanIp: string;
}

export type LeadSegment = 'hot' | 'warm' | 'cold';

export interface LeadSubmissionInput {
  name: string;
  contact: string;                  // Telegram @handle or email
  interests: string[];
  consentPd: boolean;               // 152-FZ mandatory for prize claim
  consentMarketing: boolean;        // 38-FZ separate optional checkbox
  npsScore: number | null;          // 0-10
}

export interface LeadRecord {
  id: string;
  eventId: string;
  playerId: string;
  nickname: string;
  isBot: boolean;
  name: string;
  contact: string;
  interests: string[];
  consentPd: boolean;
  consentMarketing: boolean;
  npsScore: number | null;
  gameScore: number;
  rank: number;
  correctCount: number;
  answeredCount: number;
  roundsParticipated: number;
  askedQuestion: boolean;
  engagementIndex: number;          // 0..100
  segment: LeadSegment;             // hot / warm / cold
  createdAt: string;
}

export interface EventAnalytics {
  eventId: string;
  totalPlayers: number;
  humanPlayers: number;
  botPlayers: number;
  playedPitstop1: number;
  reachedFinale: number;
  leadsCollected: number;
  marketingConsentCount: number;
  expertQuestionsCount: number;
  conversionToLeadPct: number;
  marketingConsentPct: number;
  avgNps: number | null;
  segmentCounts: Record<LeadSegment, number>;
  interestCounts: Record<string, number>;
  leads: LeadRecord[];
}
