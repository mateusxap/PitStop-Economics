import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Home, Monitor, Smartphone } from 'lucide-react';
import { PlayerPage } from './PlayerPage';
import { StagePage } from './StagePage';

/**
 * Investor & Professor 1-Screen Showcase:
 * Left = Live 16:9 Projector Stage (with Autonomous Show Director + Russian Announcer)
 * Right = Real interactive Smartphone Controller connected over real WebSocket!
 */
export const SplitDemoPage: React.FC = () => {
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#050811]">
      {/* Thin Top Showcase Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-slate-950 px-4 py-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-2.5 py-1 font-black text-slate-950">
            LIVE DEMO · 1 ЭКРАН
          </span>
          <span className="hidden font-semibold text-slate-300 sm:inline">
            Слева — проектор зала (Автопилот + диктор) · Справа — реальный смартфон участника (WebSocket)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/stage/PITSTOP"
            className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
          >
            <Monitor className="h-3.5 w-3.5 text-cyan-400" /> Полная сцена
          </Link>
          <Link
            to="/admin"
            className="flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-300 hover:bg-emerald-500/30"
          >
            <BarChart3 className="h-3.5 w-3.5" /> Админка и CSV
          </Link>
          <Link
            to="/"
            className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 font-bold text-slate-300 hover:bg-slate-800"
          >
            <Home className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Left: Live Stage */}
        <div className="h-full overflow-hidden border-r border-white/10 lg:col-span-8 xl:col-span-9">
          <StagePage codeOverride="PITSTOP" embedded highlightPlayerId={myPlayerId} />
        </div>

        {/* Right: Simulated iPhone Frame with Real Player Controller */}
        <div className="flex h-full flex-col items-center justify-center bg-[#060913] p-3 lg:col-span-4 xl:col-span-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            <Smartphone className="h-3.5 w-3.5" /> Пульт участника (PWA)
          </div>
          <div className="relative flex h-[calc(100%-26px)] w-full max-w-[390px] flex-col overflow-hidden rounded-[34px] border-[5px] border-slate-700 bg-[#070B14] shadow-[0_0_50px_rgba(6,182,212,0.18)]">
            {/* Notch */}
            <div className="mx-auto mt-1.5 h-4 w-28 shrink-0 rounded-full bg-slate-900 ring-1 ring-white/10" />
            <div className="flex-1 overflow-hidden">
              <PlayerPage
                codeOverride="PITSTOP"
                isolated
                onPlayerIdentified={setMyPlayerId}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
