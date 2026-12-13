import type { EventAnalytics, LeadRecord, LeadSegment, PlayerState } from '@pitstop/shared';

export function computeAnalytics(
  eventId: string,
  players: PlayerState[],
  leads: LeadRecord[],
  expertQuestionsCount: number,
): EventAnalytics {
  const totalPlayers = players.length;
  const humanPlayers = players.filter((p) => !p.isBot).length;
  const botPlayers = players.filter((p) => p.isBot).length;

  const playedPitstop1 = players.filter((p) => p.roundsParticipated.includes(1)).length;
  const reachedFinale = players.filter(
    (p) => p.roundsParticipated.includes(4) || p.roundsParticipated.includes(5),
  ).length;

  const leadsCollected = leads.length;
  const marketingConsentCount = leads.filter((l) => l.consentMarketing).length;

  const conversionToLeadPct =
    totalPlayers > 0 ? Math.round((leadsCollected / totalPlayers) * 100) : 0;
  const marketingConsentPct =
    leadsCollected > 0 ? Math.round((marketingConsentCount / leadsCollected) * 100) : 0;

  const npsVals = leads
    .map((l) => l.npsScore)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const avgNps =
    npsVals.length > 0
      ? Math.round((npsVals.reduce((a, b) => a + b, 0) / npsVals.length) * 10) / 10
      : null;

  const segmentCounts: Record<LeadSegment, number> = { hot: 0, warm: 0, cold: 0 };
  const interestCounts: Record<string, number> = {};

  for (const lead of leads) {
    segmentCounts[lead.segment] = (segmentCounts[lead.segment] ?? 0) + 1;
    for (const interest of lead.interests) {
      interestCounts[interest] = (interestCounts[interest] ?? 0) + 1;
    }
  }

  return {
    eventId,
    totalPlayers,
    humanPlayers,
    botPlayers,
    playedPitstop1,
    reachedFinale,
    leadsCollected,
    marketingConsentCount,
    expertQuestionsCount,
    conversionToLeadPct,
    marketingConsentPct,
    avgNps,
    segmentCounts,
    interestCounts,
    leads,
  };
}

function escapeCsvCell(value: string | number | boolean | null): string {
  const str = value === null ? '' : String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const SEGMENT_RU: Record<LeadSegment, string> = {
  hot: 'Горячий',
  warm: 'Тёплый',
  cold: 'Холодный',
};

/**
 * Generates semicolon-delimited UTF-8 BOM CSV so Microsoft Excel (Russian locale)
 * opens Cyrillic columns cleanly in one double-click.
 */
export function buildLeadsCsv(leads: LeadRecord[]): string {
  const header = [
    'Имя',
    'Контакт (Telegram / Email)',
    'Ник в игре',
    'Сегмент лида',
    'Индекс вовлечённости (0-100)',
    'Интересы',
    'Очки',
    'Место',
    'Верных ответов',
    'Всего ответов',
    'Задал вопрос эксперту',
    'Согласие ПД (152-ФЗ)',
    'Согласие рассылка (38-ФЗ)',
    'Оценка NPS (0-10)',
    'Тип участника',
    'Дата',
  ];

  const lines = [header.map(escapeCsvCell).join(';')];
  for (const l of leads) {
    lines.push(
      [
        l.name,
        l.contact,
        l.nickname,
        SEGMENT_RU[l.segment],
        l.engagementIndex,
        l.interests.join(', '),
        l.gameScore,
        l.rank,
        l.correctCount,
        l.answeredCount,
        l.askedQuestion ? 'Да' : 'Нет',
        l.consentPd ? 'Да' : 'Нет',
        l.consentMarketing ? 'Да' : 'Нет',
        l.npsScore ?? '',
        l.isBot ? 'Демо-бот' : 'Участник',
        l.createdAt,
      ]
        .map(escapeCsvCell)
        .join(';'),
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}
