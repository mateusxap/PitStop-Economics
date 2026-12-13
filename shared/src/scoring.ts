import type { LeadSegment } from './types.js';

export interface AnswerScoreInput {
  isCorrect: boolean;
  basePoints: number;
  speedBonusMax: number;
  timeRemainingMs: number;
  durationMs: number;
  streakBefore: number;
  multiplier: number;
  boosterActive: boolean;
}

export interface AnswerScoreResult {
  pointsAwarded: number;
  newStreak: number;
  streakMultiplier: number;
  speedBonus: number;
}

/**
 * Pure deterministic scoring formula matching PROJECT.md Section 8.4–8.6:
 * - Correct answer: basePoints + up to 50% speed bonus
 * - Streak >= 3 consecutive correct answers: x1.5 multiplier
 * - Round multiplier: x1 (pit-stops), x2 / x3 (Big Race Finale)
 * - Armed Booster (earned via Ask Expert): x2 on that question
 */
export function calculateAnswerScore(input: AnswerScoreInput): AnswerScoreResult {
  if (!input.isCorrect) {
    return {
      pointsAwarded: 0,
      newStreak: 0,
      streakMultiplier: 1,
      speedBonus: 0,
    };
  }

  const newStreak = input.streakBefore + 1;
  const streakMultiplier = newStreak >= 3 ? 1.5 : 1;
  const ratio = input.durationMs > 0
    ? Math.max(0, Math.min(1, input.timeRemainingMs / input.durationMs))
    : 0;
  const speedBonus = Math.round(input.speedBonusMax * ratio);
  const boosterMult = input.boosterActive ? 2 : 1;

  const raw = (input.basePoints + speedBonus) * streakMultiplier * input.multiplier * boosterMult;
  return {
    pointsAwarded: Math.round(raw),
    newStreak,
    streakMultiplier,
    speedBonus,
  };
}

export interface LeadScoringInput {
  roundsParticipated: number;
  totalRounds: number;
  askedQuestion: boolean;
  interests: string[];
  consentMarketing: boolean;
  correctCount: number;
  answeredCount: number;
}

export interface LeadScoringResult {
  engagementIndex: number; // 0..100
  segment: LeadSegment;
}

/**
 * Pure behavioral lead-scoring model matching PROJECT.md Section 8.9:
 * - Participation across pit-stops & finale (up to 30 pts)
 * - Asked question to company/expert (20 pts)
 * - Selected target interest / internship (20 pts)
 * - Marketing consent 38-FZ (15 pts)
 * - Domain competency accuracy (up to 15 pts)
 * Thresholds: >= 70 -> 'hot', 40..69 -> 'warm', < 40 -> 'cold'
 */
export function calculateLeadScore(input: LeadScoringInput): LeadScoringResult {
  let score = 0;

  const roundRatio = input.totalRounds > 0
    ? Math.min(1, input.roundsParticipated / input.totalRounds)
    : 0;
  score += Math.round(roundRatio * 30);

  if (input.askedQuestion) {
    score += 20;
  }

  if (input.interests.length > 0) {
    score += input.interests.includes('internship') ? 20 : 15;
  }

  if (input.consentMarketing) {
    score += 15;
  }

  if (input.answeredCount > 0) {
    const accuracy = Math.min(1, input.correctCount / input.answeredCount);
    score += Math.round(accuracy * 15);
  }

  const engagementIndex = Math.max(0, Math.min(100, score));
  const segment: LeadSegment =
    engagementIndex >= 70 ? 'hot' : engagementIndex >= 40 ? 'warm' : 'cold';

  return { engagementIndex, segment };
}
