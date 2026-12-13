import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Award, Crown, Gift, Trophy } from 'lucide-react';
import { AVATARS, TEAMS, type EventBranding, type PlayerState, type TeamStanding } from '@pitstop/shared';

interface PodiumCelebrationProps {
  players: PlayerState[];
  teams: TeamStanding[];
  branding: EventBranding;
}

const AVATAR_ICON = Object.fromEntries(AVATARS.map((a) => [a.id, a.icon])) as Record<string, string>;
const TEAM_COLOR = Object.fromEntries(TEAMS.map((t) => [t.id, t.color])) as Record<string, string>;

export const PodiumCelebration: React.FC<PodiumCelebrationProps> = ({
  players,
  teams,
  branding,
}) => {
  useEffect(() => {
    const colors = [branding.accentColor, '#FACC15', '#EF4444', '#3B82F6', '#10B981'];
    confetti({ particleCount: 90, spread: 78, origin: { y: 0.6 }, colors });
    const t1 = setTimeout(() => {
      confetti({ particleCount: 65, angle: 60, spread: 60, origin: { x: 0.1, y: 0.65 }, colors });
      confetti({ particleCount: 65, angle: 120, spread: 60, origin: { x: 0.9, y: 0.65 }, colors });
    }, 650);
    return () => clearTimeout(t1);
  }, [branding.accentColor]);

  const top3 = [players[1], players[0], players[2]].filter(Boolean) as PlayerState[];
  const winningTeam = teams[0];

  const heights: Record<number, string> = {
    1: 'h-48',
    2: 'h-36',
    3: 'h-28',
  };
  const medals: Record<number, { label: string; ring: string; bg: string }> = {
    1: { label: '1 МЕСТО', ring: 'border-amber-400 shadow-amber-500/30', bg: 'from-amber-400/30 to-amber-600/10' },
    2: { label: '2 МЕСТО', ring: 'border-slate-300 shadow-slate-400/20', bg: 'from-slate-300/25 to-slate-500/10' },
    3: { label: '3 МЕСТО', ring: 'border-orange-400 shadow-orange-500/20', bg: 'from-orange-400/25 to-orange-600/10' },
  };

  return (
    <div className="flex flex-col items-center justify-between gap-6">
      <div className="text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-amber-300">
          <Trophy className="h-4 w-4" /> Финиш шоу · Пьедестал чемпионов
        </div>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-white md:text-4xl">
          Поздравляем победителей!
        </h2>
      </div>

      {/* Podium Columns */}
      <div className="flex w-full max-w-3xl items-end justify-center gap-4 px-2 pt-4">
        {top3.map((p) => {
          const rank = p.rank <= 3 ? p.rank : 3;
          const m = medals[rank];
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 40, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: rank === 1 ? 0.35 : rank === 2 ? 0.15 : 0.5, type: 'spring' }}
              className="flex flex-1 flex-col items-center"
            >
              <div className="mb-2 flex flex-col items-center text-center">
                {rank === 1 && <Crown className="mb-1 h-8 w-8 animate-bounce text-amber-400" />}
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-3xl shadow-xl"
                  style={{
                    borderColor: TEAM_COLOR[p.teamId] ?? '#06B6D4',
                    backgroundColor: `${TEAM_COLOR[p.teamId] ?? '#06B6D4'}25`,
                  }}
                >
                  {AVATAR_ICON[p.avatarId] ?? '🏎️'}
                </div>
                <div className="mt-2 max-w-[160px] truncate text-base font-extrabold text-white md:text-lg">
                  {p.nickname}
                </div>
                <div className="font-mono text-sm font-bold text-cyan-300">
                  {p.score} очк.
                </div>
              </div>
              <div
                className={`flex w-full flex-col items-center justify-center rounded-t-2xl border-2 bg-gradient-to-b shadow-2xl ${heights[rank]} ${m.ring} ${m.bg}`}
              >
                <span className="text-3xl font-black text-white">{rank}</span>
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
                  {m.label}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Bottom Cards: Winning Team + Prize CTA */}
      <div className="grid w-full max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
        {winningTeam && (
          <div className="glass-panel flex items-center gap-4 rounded-2xl p-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
              style={{ backgroundColor: `${winningTeam.color}28`, border: `1px solid ${winningTeam.color}` }}
            >
              <Award className="h-6 w-6" style={{ color: winningTeam.color }} />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Команда-победитель
              </div>
              <div className="text-lg font-extrabold text-white">{winningTeam.name}</div>
              <div className="font-mono text-xs text-slate-300">
                {winningTeam.score} командных очков · {winningTeam.memberCount} гонщиков
              </div>
            </div>
          </div>
        )}

        <div className="glass-panel flex items-center gap-4 rounded-2xl border-cyan-400/30 p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
            <Gift className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Заберите приз в телефоне!
            </div>
            <div className="text-base font-extrabold text-white">{branding.prizeTitle}</div>
            <div className="text-xs text-slate-300">
              Оставьте контакт на экране смартфона — выдача у стенда «{branding.companyName}»
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
