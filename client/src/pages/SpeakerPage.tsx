import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bot,
  Captions,
  CaptionsOff,
  MessageSquare,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Zap,
} from 'lucide-react';
import { TIMING_PRESETS, type ShowSnapshot, type TimingPresetKey } from '@pitstop/shared';
import { getSocket } from '../lib/socket';

export const SpeakerPage: React.FC = () => {
  const { code: rawCode } = useParams();
  const code = (rawCode ?? 'PITSTOP').toUpperCase();
  const [snapshot, setSnapshot] = useState<ShowSnapshot | null>(null);

  useEffect(() => {
    const socket = getSocket();
    const sub = () => {
      socket.emit('stage:subscribe', { code }, (res) => {
        if (res.ok && res.data) setSnapshot(res.data);
      });
    };
    const onSnap = (snap: ShowSnapshot) => {
      if (snap.code === code) setSnapshot(snap);
    };
    socket.on('show:snapshot', onSnap);
    socket.on('connect', sub);
    if (socket.connected) sub();
    return () => {
      socket.off('show:snapshot', onSnap);
      socket.off('connect', sub);
    };
  }, [code]);

  const sock = getSocket();

  return (
    <div className="racing-grid-bg min-h-screen p-4">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="glass-panel flex items-center justify-between rounded-2xl p-4">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-cyan-300">
              Пульт спикера (опциональный) · Комната {code}
            </div>
            <h1 className="text-lg font-black text-white">
              {snapshot?.branding.eventTitle ?? 'Подключение...'}
            </h1>
          </div>
          <Link
            to={`/stage/${code}`}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-300"
          >
            <Monitor className="h-4 w-4" /> Сцена
          </Link>
        </div>

        {snapshot && (
          <>
            <div className="glass-panel rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">Текущая фаза</div>
                  <div className="text-lg font-black text-white">
                    {snapshot.currentRoundTitle} ({snapshot.phase})
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      sock.emit('director:toggle_subtitles', {
                        code,
                        showSubtitles: !snapshot.showSubtitles,
                      })
                    }
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-black ${
                      snapshot.showSubtitles
                        ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                        : 'border-white/15 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {snapshot.showSubtitles ? <Captions className="h-4 w-4" /> : <CaptionsOff className="h-4 w-4" />}
                    {snapshot.showSubtitles ? 'Субтитры ВКЛ' : 'Субтитры ВЫКЛ'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sock.emit('director:toggle_autopilot', {
                        code,
                        autopilot: !snapshot.autopilot,
                      })
                    }
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-black ${
                      snapshot.autopilot
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                        : 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                    {snapshot.autopilot ? 'Автопилот ВКЛ' : 'Ручное управление'}
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => sock.emit('director:start_now', { code })}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-xs font-black text-slate-950"
                >
                  <Play className="h-4 w-4" /> Старт шоу
                </button>
                <button
                  type="button"
                  onClick={() => sock.emit('director:toggle_pause', { code })}
                  className="flex items-center justify-center gap-2 rounded-xl bg-slate-800 py-3 text-xs font-bold text-white"
                >
                  <Pause className="h-4 w-4" /> {snapshot.paused ? 'Продолжить' : 'Пауза'}
                </button>
                <button
                  type="button"
                  onClick={() => sock.emit('director:next_step', { code })}
                  className="flex items-center justify-center gap-2 rounded-xl bg-cyan-400 py-3 text-xs font-black text-slate-950"
                >
                  <SkipForward className="h-4 w-4" /> Далее
                </button>
                <button
                  type="button"
                  onClick={() => sock.emit('director:reset_show', { code, keepBots: false })}
                  className="flex items-center justify-center gap-2 rounded-xl bg-rose-500/20 py-3 text-xs font-bold text-rose-300"
                >
                  <RotateCcw className="h-4 w-4" /> Сброс
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => sock.emit('director:add_bots', { code, count: 10 })}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200"
                >
                  <Bot className="h-4 w-4 text-cyan-400" /> +10 виртуальных игроков ({snapshot.players.length} в зале)
                </button>
                <div className="flex gap-1.5">
                  {(['pitch', 'standard', 'kiosk'] as TimingPresetKey[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => sock.emit('director:set_preset', { code, preset: k })}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                        snapshot.timingPreset === k
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {TIMING_PRESETS[k].label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Incoming Expert Questions */}
            <div className="glass-panel rounded-2xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-extrabold text-white">
                  <MessageSquare className="h-4 w-4 text-amber-400" /> Вопросы из зала ({snapshot.expertQuestions.length})
                </span>
                {snapshot.spotlightQuestion && (
                  <button
                    type="button"
                    onClick={() => sock.emit('director:spotlight_question', { code, questionId: null })}
                    className="text-xs font-bold text-rose-300 underline"
                  >
                    Скрыть с экрана
                  </button>
                )}
              </div>
              {snapshot.expertQuestions.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Вопросов пока нет — участники могут отправлять их с телефона за Бустер ×2.
                </p>
              ) : (
                <div className="space-y-2">
                  {snapshot.expertQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/90 p-3"
                    >
                      <div>
                        <div className="text-[11px] font-bold text-cyan-300">{q.nickname}</div>
                        <div className="text-xs text-white">{q.text}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          sock.emit('director:spotlight_question', {
                            code,
                            questionId: q.spotlighted ? null : q.id,
                          })
                        }
                        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                          q.spotlighted
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        <Sparkles className="mr-1 inline h-3 w-3" />
                        {q.spotlighted ? 'На экране' : 'На проектор'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
