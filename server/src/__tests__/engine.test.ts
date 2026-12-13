import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateAnswerScore,
  calculateLeadScore,
} from '@pitstop/shared';
import { PitStopDatabase } from '../db/database.js';
import { createDefaultDemoEvent } from '../db/seed.js';
import { ShowDirector } from '../engine/ShowDirector.js';
import { buildLeadsCsv } from '../services/AnalyticsService.js';

test('calculateAnswerScore computes speed bonus, streak x1.5, finale multiplier & booster', () => {
  const wrong = calculateAnswerScore({
    isCorrect: false,
    basePoints: 100,
    speedBonusMax: 50,
    timeRemainingMs: 10000,
    durationMs: 10000,
    streakBefore: 4,
    multiplier: 2,
    boosterActive: true,
  });
  assert.equal(wrong.pointsAwarded, 0);
  assert.equal(wrong.newStreak, 0);

  const fastStreakBooster = calculateAnswerScore({
    isCorrect: true,
    basePoints: 100,
    speedBonusMax: 50,
    timeRemainingMs: 10000,
    durationMs: 10000,
    streakBefore: 2, // becomes 3 -> x1.5
    multiplier: 2,   // finale x2
    boosterActive: true, // x2
  });
  // (100 + 50) * 1.5 * 2 * 2 = 900
  assert.equal(fastStreakBooster.pointsAwarded, 900);
  assert.equal(fastStreakBooster.newStreak, 3);
  assert.equal(fastStreakBooster.streakMultiplier, 1.5);
});

test('calculateLeadScore classifies hot, warm, and cold leads accurately', () => {
  const hot = calculateLeadScore({
    roundsParticipated: 5,
    totalRounds: 5,
    askedQuestion: true,
    interests: ['internship', 'backend'],
    consentMarketing: true,
    correctCount: 9,
    answeredCount: 10,
  });
  assert.equal(hot.segment, 'hot');
  assert.ok(hot.engagementIndex >= 90);

  const warm = calculateLeadScore({
    roundsParticipated: 3,
    totalRounds: 5,
    askedQuestion: false,
    interests: ['frontend'],
    consentMarketing: true,
    correctCount: 4,
    answeredCount: 8,
  });
  assert.equal(warm.segment, 'warm');

  const cold = calculateLeadScore({
    roundsParticipated: 1,
    totalRounds: 5,
    askedQuestion: false,
    interests: [],
    consentMarketing: false,
    correctCount: 1,
    answeredCount: 5,
  });
  assert.equal(cold.segment, 'cold');
});

test('ShowDirector runs full autonomous lifecycle from lobby to podium, lead capture & CSV export', () => {
  const db = new PitStopDatabase(':memory:');
  const event = createDefaultDemoEvent();
  event.autoFillBots = false;
  event.autopilot = false; // drive transitions deterministically in unit test
  event.questions = [
    event.questions[0], // Blitz
    event.questions[3], // Find Bug
    event.questions[5], // Team Storm
    event.questions[8], // Finale x3
    event.questions[9], // Top-5 Duel
  ];
  db.saveEvent(event);

  const voiceEvents: string[] = [];
  const director = new ShowDirector(event, db, {
    onSnapshot: () => {},
    onVoice: (cue) => voiceEvents.push(cue.event),
  });

  // 1. Players join
  const { player: p1 } = director.joinPlayer('Матвей', 'formula');
  const { player: p2 } = director.joinPlayer('Диана', 'rocket');
  assert.equal(director.getSnapshot().players.length, 2);

  // 2. Ask expert grants booster
  const askRes = director.askExpert(p1.sessionToken, 'Какой стек используется в ТехноЛаб?');
  assert.equal(askRes.ok, true);
  assert.equal(askRes.boosterGranted, true);

  // 3. Countdown -> Stage Intro -> Blitz question -> Answer -> Reveal
  director.startNow();
  assert.equal(director.getSnapshot().phase, 'countdown');
  director.nextStep(); // stage_intro (Blitz)
  assert.equal(director.getSnapshot().phase, 'stage_intro');
  director.nextStep(); // question (Blitz)
  const qBlitz = director.getSnapshot().currentQuestion!;
  assert.equal(qBlitz.kind, 'blitz');
  const ans1 = director.submitAnswer(p1.sessionToken, qBlitz.id, 'a');
  assert.equal(ans1.ok, true);
  director.nextStep(); // reveal
  assert.equal(director.getSnapshot().phase, 'reveal');
  assert.ok(director.getSnapshot().players.find((p) => p.id === p1.id)!.score > 0);

  // 4. Advance through Find Bug, Team Storm, Finale (arm booster!), Betting, Duel -> Podium
  director.nextStep(); // intro Find Bug
  director.nextStep(); // question Find Bug
  const qBug = director.getSnapshot().currentQuestion!;
  assert.equal(qBug.kind, 'find_bug');
  assert.equal(director.submitAnswer(p1.sessionToken, qBug.id, undefined, 3).ok, true);
  director.nextStep(); // reveal Find Bug

  director.nextStep(); // intro Team Storm
  director.nextStep(); // question Team Storm
  const qTeam = director.getSnapshot().currentQuestion!;
  assert.equal(director.submitAnswer(p1.sessionToken, qTeam.id, 'a').ok, true);
  assert.equal(director.submitAnswer(p2.sessionToken, qTeam.id, 'a').ok, true);
  director.nextStep(); // reveal Team Storm

  director.nextStep(); // intro Finale
  director.nextStep(); // question Finale x3
  const arm = director.armBooster(p1.sessionToken);
  assert.equal(arm.ok, true);
  assert.equal(arm.armed, true);
  const qFin = director.getSnapshot().currentQuestion!;
  assert.equal(director.submitAnswer(p1.sessionToken, qFin.id, 'b').ok, true);
  director.nextStep(); // reveal Finale

  director.nextStep(); // betting phase before Duel!
  assert.equal(director.getSnapshot().phase, 'betting');
  assert.equal(director.getSnapshot().duelFinalistIds.length, 2);

  director.nextStep(); // intro Duel
  director.nextStep(); // question Duel
  const qDuel = director.getSnapshot().currentQuestion!;
  assert.equal(director.submitAnswer(p1.sessionToken, qDuel.id, 'a').ok, true);
  director.nextStep(); // reveal Duel
  director.nextStep(); // podium!
  assert.equal(director.getSnapshot().phase, 'podium');

  // 5. Submit lead (152-FZ check!)
  const rejectedLead = director.submitLead(p1.sessionToken, {
    name: 'Матвей Харин',
    contact: '@m_kharin',
    interests: ['internship', 'backend'],
    consentPd: false, // must reject!
    consentMarketing: true,
    npsScore: 10,
  });
  assert.equal(rejectedLead.ok, false);

  const okLead = director.submitLead(p1.sessionToken, {
    name: 'Матвей Харин',
    contact: '@m_kharin',
    interests: ['internship', 'backend'],
    consentPd: true,
    consentMarketing: true,
    npsScore: 10,
  });
  assert.equal(okLead.ok, true);
  assert.equal(okLead.lead?.segment, 'hot');

  // 6. Verify analytics & CSV export with UTF-8 BOM
  const analytics = director.getAnalytics();
  assert.equal(analytics.leadsCollected, 1);
  assert.equal(analytics.segmentCounts.hot, 1);
  const csv = buildLeadsCsv(analytics.leads);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('Матвей Харин'));
  assert.ok(csv.includes('Горячий'));
  assert.ok(voiceEvents.includes('race_start'));
  assert.ok(voiceEvents.includes('winner_podium'));

  // 7. Verify showSubtitles setting persists and toggles cleanly
  assert.equal(director.getSnapshot().showSubtitles, true);
  director.toggleSubtitles(false);
  assert.equal(director.getSnapshot().showSubtitles, false);
  assert.equal(db.getEventByCode(event.code)?.showSubtitles, false);

  director.dispose();
  db.close();
});
