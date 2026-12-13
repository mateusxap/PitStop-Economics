export const TEAMS = [
  {
    id: 'red',
    name: 'Красные Молнии',
    shortName: 'Красные',
    color: '#EF4444',
    glow: 'rgba(239, 68, 68, 0.55)',
    bg: 'rgba(239, 68, 68, 0.16)',
    emoji: '⚡',
  },
  {
    id: 'blue',
    name: 'Синие Турбо',
    shortName: 'Синие',
    color: '#3B82F6',
    glow: 'rgba(59, 130, 246, 0.55)',
    bg: 'rgba(59, 130, 246, 0.16)',
    emoji: '🚀',
  },
  {
    id: 'green',
    name: 'Зелёные Векторы',
    shortName: 'Зелёные',
    color: '#10B981',
    glow: 'rgba(16, 185, 129, 0.55)',
    bg: 'rgba(16, 185, 129, 0.16)',
    emoji: '🌿',
  },
  {
    id: 'gold',
    name: 'Золотые Драйверы',
    shortName: 'Золотые',
    color: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.55)',
    bg: 'rgba(245, 158, 11, 0.16)',
    emoji: '🔥',
  },
] as const;

export type TeamId = (typeof TEAMS)[number]['id'];

export const AVATARS = [
  { id: 'formula', label: 'Болид F1', icon: '🏎️', accent: '#EF4444' },
  { id: 'rocket', label: 'Ракета', icon: '🚀', accent: '#3B82F6' },
  { id: 'cyber', label: 'Кибер-пилот', icon: '🤖', accent: '#06B6D4' },
  { id: 'fox', label: 'Турбо-лис', icon: '🦊', accent: '#F97316' },
  { id: 'cat', label: 'Неон-кот', icon: '🐱', accent: '#A855F7' },
  { id: 'bolt', label: 'Молния', icon: '⚡', accent: '#EAB308' },
  { id: 'dragon', label: 'Дракон', icon: '🐉', accent: '#10B981' },
  { id: 'crown', label: 'Чемпион', icon: '👑', accent: '#EC4899' },
] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];

export const INTEREST_OPTIONS = [
  { id: 'internship', label: 'Стажировка в компании' },
  { id: 'backend', label: 'Backend-разработка' },
  { id: 'frontend', label: 'Frontend / Web' },
  { id: 'data', label: 'Data / ML / Аналитика' },
  { id: 'product', label: 'Продукт / Менеджмент' },
  { id: 'demo', label: 'Демо продукта / партнёрство' },
] as const;

export const TIMING_PRESETS = {
  pitch: {
    label: 'Быстрый питч (4–5 мин)',
    lobbyCountdownSec: 15,
    introSec: 4,
    questionSec: 15,
    codeQuestionSec: 18,
    revealSec: 6,
    bettingSec: 10,
    podiumAutoResetSec: 0, // 0 = stay on podium until restarted
  },
  standard: {
    label: 'Боевое мероприятие (10–12 мин)',
    lobbyCountdownSec: 25,
    introSec: 5,
    questionSec: 18,
    codeQuestionSec: 24,
    revealSec: 8,
    bettingSec: 15,
    podiumAutoResetSec: 0,
  },
  kiosk: {
    label: 'Автономный стенд (циклический)',
    lobbyCountdownSec: 15,
    introSec: 4,
    questionSec: 14,
    codeQuestionSec: 18,
    revealSec: 6,
    bettingSec: 10,
    podiumAutoResetSec: 60, // auto-returns to lobby after 60s
  },
} as const;

export type TimingPresetKey = keyof typeof TIMING_PRESETS;

export type VoiceEventKey =
  | 'welcome_lobby'
  | 'race_start'
  | 'pitstop_blitz'
  | 'pitstop_bug'
  | 'pitstop_team'
  | 'five_seconds'
  | 'lead_change'
  | 'streak_hot'
  | 'overtake_big'
  | 'team_surge'
  | 'finale_start'
  | 'triple_points'
  | 'duel_betting'
  | 'duel_start'
  | 'winner_podium';
