import React, { useEffect, useRef } from 'react';
import { AVATARS, TEAMS, type PlayerState, type TeamStanding } from '@pitstop/shared';

interface RaceTrackCanvasProps {
  players: PlayerState[];
  teams: TeamStanding[];
  mode: 'individual' | 'team';
  accentColor?: string;
  highlightPlayerId?: string | null;
  height?: number;
}

interface SmoothState {
  progress: number;
  laneY: number;
}

const TEAM_COLORS = Object.fromEntries(TEAMS.map((t) => [t.id, t.color])) as Record<string, string>;
const AVATAR_ICONS = Object.fromEntries(AVATARS.map((a) => [a.id, a.icon])) as Record<string, string>;

/**
 * Broadcast-grade 60 FPS animated 2D motorsport track.
 * Supports smooth overtake interpolation, speed trails, hot-streak fire aura,
 * and dedicated Team Storm 4-bolide race mode.
 */
export const RaceTrackCanvas: React.FC<RaceTrackCanvasProps> = ({
  players,
  teams,
  mode,
  accentColor = '#06B6D4',
  highlightPlayerId = null,
  height = 370,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothRef = useRef<Map<string, SmoothState>>(new Map());
  const dataRef = useRef({ players, teams, mode, accentColor, highlightPlayerId });
  dataRef.current = { players, teams, mode, accentColor, highlightPlayerId };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let tick = 0;

    const draw = () => {
      tick += 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, rect.width);
      const h = Math.max(200, rect.height);

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const { players: curPlayers, teams: curTeams, mode: curMode, accentColor: accent, highlightPlayerId: hlId } =
        dataRef.current;

      // 1. Deep carbon track asphalt background
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#090F1E');
      bgGrad.addColorStop(0.5, '#0D1528');
      bgGrad.addColorStop(1, '#080D1B');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const padTop = 32;
      const padBot = 24;
      const startX = 76;
      const finishX = w - 64;
      const trackLen = Math.max(120, finishX - startX);

      // 2. F1 Red/White alternating curbs (top & bottom)
      const curbW = 26;
      const curbH = 9;
      for (let x = 0; x < w; x += curbW) {
        const isRed = Math.floor(x / curbW) % 2 === 0;
        ctx.fillStyle = isRed ? '#EF4444' : '#E2E8F0';
        ctx.fillRect(x, 6, curbW - 1, curbH);
        ctx.fillRect(x, h - 6 - curbH, curbW - 1, curbH);
      }

      // 3. Distance telemetry markers (25%, 50%, 75%)
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (const pct of [0.25, 0.5, 0.75]) {
        const mx = startX + trackLen * pct;
        ctx.beginPath();
        ctx.moveTo(mx, padTop);
        ctx.lineTo(mx, h - padBot);
        ctx.stroke();

        ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.round(pct * 100)}%`, mx, 23);
      }
      ctx.restore();

      // 4. Start line & Checkered Finish Gantry
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, padTop);
      ctx.lineTo(startX, h - padBot);
      ctx.stroke();

      const sq = 8;
      for (let y = padTop; y < h - padBot; y += sq) {
        for (let c = 0; c < 2; c++) {
          const isWhite = (Math.floor((y - padTop) / sq) + c) % 2 === 0;
          ctx.fillStyle = isWhite ? '#F8FAFC' : '#0F172A';
          ctx.fillRect(finishX + c * sq, y, sq, Math.min(sq, h - padBot - y));
        }
      }
      ctx.fillStyle = accent;
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FINISH', finishX + sq, 23);

      // 5. Build active lane items (either Top-10 individuals or 4 Teams)
      const items =
        curMode === 'team'
          ? curTeams.map((t, idx) => ({
              id: `team_${t.teamId}`,
              label: t.name,
              sub: `${t.score} очк.${t.lastAccuracyPct > 0 ? ` · ${t.lastAccuracyPct}%` : ''}`,
              color: t.color,
              icon: TEAMS.find((x) => x.id === t.teamId)?.emoji ?? '🏎️',
              score: t.score,
              rank: idx + 1,
              streak: 0,
              delta: 0,
              isHighlighted: false,
            }))
          : curPlayers.slice(0, 10).map((p, idx) => ({
              id: p.id,
              label: p.nickname,
              sub: `${p.score}`,
              color: TEAM_COLORS[p.teamId] ?? accent,
              icon: AVATAR_ICONS[p.avatarId] ?? '🏎️',
              score: p.score,
              rank: idx + 1,
              streak: p.streak,
              delta: p.lastPointsDelta,
              isHighlighted: p.id === hlId,
            }));

      const laneCount = Math.max(curMode === 'team' ? 4 : 6, items.length);
      const usableH = h - padTop - padBot;
      const laneH = usableH / laneCount;

      // Draw lane dividers
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < laneCount; i++) {
        const ly = padTop + i * laneH;
        ctx.beginPath();
        ctx.moveTo(12, ly);
        ctx.lineTo(w - 12, ly);
        ctx.stroke();
      }

      if (items.length === 0) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.font = '600 15px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Стартовая решётка готова — ждём первых гонщиков по QR-коду...', w / 2, h / 2);
        ctx.restore();
        rafId = requestAnimationFrame(draw);
        return;
      }

      const maxScore = Math.max(curMode === 'team' ? 600 : 400, ...items.map((it) => it.score));

      // Draw each racer / bolide with smooth physics interpolation
      items.forEach((it, idx) => {
        const targetProgress = it.score > 0 ? Math.min(0.96, 0.06 + (it.score / maxScore) * 0.88) : 0.03;
        const targetY = padTop + (idx + 0.5) * laneH;

        const prev = smoothRef.current.get(it.id) ?? { progress: 0.02, laneY: targetY };
        const speed = targetProgress - prev.progress;
        prev.progress += speed * 0.085;
        prev.laneY += (targetY - prev.laneY) * 0.12;
        smoothRef.current.set(it.id, prev);

        const carX = startX + prev.progress * trackLen;
        const carY = prev.laneY;
        const isTeam = curMode === 'team';
        const podW = isTeam ? 58 : 42;
        const podH = Math.min(laneH * 0.72, isTeam ? 38 : 26);

        // Rank badge on far left
        ctx.fillStyle = it.rank === 1 ? '#FACC15' : it.rank === 2 ? '#CBD5E1' : it.rank === 3 ? '#FB923C' : 'rgba(148,163,184,0.55)';
        ctx.font = `800 ${isTeam ? 14 : 11}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`#${it.rank}`, startX - 18, carY + 4);

        // Glowing speed trail behind car!
        const trailLen = Math.max(26, (carX - startX) * 0.85);
        const trailGrad = ctx.createLinearGradient(carX - trailLen, carY, carX, carY);
        trailGrad.addColorStop(0, 'rgba(0,0,0,0)');
        trailGrad.addColorStop(1, `${it.color}88`);
        ctx.fillStyle = trailGrad;
        ctx.fillRect(Math.max(startX, carX - trailLen), carY - podH * 0.24, Math.min(trailLen, carX - startX), podH * 0.48);

        // Hot streak aura (>=3 in a row)
        if (it.streak >= 3) {
          const pulse = 0.65 + 0.35 * Math.sin(tick * 0.16);
          ctx.save();
          ctx.shadowColor = '#F59E0B';
          ctx.shadowBlur = 18 * pulse;
          ctx.strokeStyle = `rgba(251, 191, 36, ${0.8 * pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(carX - podW / 2 - 4, carY - podH / 2 - 3, podW + 8, podH + 6, 12);
          ctx.stroke();
          ctx.restore();
        }

        // Sleek aerodynamic F1 pod body
        ctx.save();
        ctx.shadowColor = it.isHighlighted ? '#FFFFFF' : it.color;
        ctx.shadowBlur = it.rank === 1 || it.isHighlighted ? 18 : 10;
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.roundRect(carX - podW / 2, carY - podH / 2, podW, podH, [8, 14, 14, 8]);
        ctx.fill();

        // Cockpit highlight stripe
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(carX - podW / 4, carY - podH / 2 + 2, podW * 0.45, 3);
        ctx.restore();

        // Highlight ring for current player (e.g. in split demo)
        if (it.isHighlighted) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(carX - podW / 2 - 2, carY - podH / 2 - 2, podW + 4, podH + 4, 12);
          ctx.stroke();
        }

        // Emoji avatar inside pod
        ctx.font = `${isTeam ? 19 : 14}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.icon, carX, carY + 1);

        // Nickname + score telemetry pill (placed left of car if near finish, else right of car)
        const nearRight = carX + podW / 2 + 125 > finishX;
        const labelX = nearRight ? carX - podW / 2 - 8 : carX + podW / 2 + 10;
        ctx.textAlign = nearRight ? 'right' : 'left';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = it.isHighlighted ? '#22D3EE' : '#F8FAFC';
        ctx.font = `700 ${isTeam ? 13 : 11.5}px Inter, sans-serif`;
        const crown = it.rank === 1 && it.score > 0 ? '👑 ' : '';
        const flame = it.streak >= 3 ? ' 🔥' : '';
        ctx.fillText(`${crown}${it.label}${flame}`, labelX, carY - (isTeam ? 7 : 0));

        if (isTeam) {
          ctx.fillStyle = '#94A3B8';
          ctx.font = '600 10.5px "JetBrains Mono", monospace';
          ctx.fillText(it.sub, labelX, carY + 9);
        } else {
          // Score pill at right edge of track
          ctx.textAlign = 'right';
          ctx.fillStyle = '#E2E8F0';
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillText(`${it.score}`, w - 10, carY);
        }
      });

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl"
      style={{ height }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
};
