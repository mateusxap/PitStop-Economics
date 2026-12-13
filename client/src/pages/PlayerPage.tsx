import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Flame,
  Gift,
  HelpCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AVATARS,
  INTEREST_OPTIONS,
  TEAMS,
  type AvatarId,
  type LeadRecord,
  type PlayerState,
  type ShowSnapshot,
} from '@pitstop/shared';
import { CodeBugViewer } from '../components/CodeBugViewer';
import { createIsolatedSocket, getSocket, type PitStopSocket } from '../lib/socket';

interface PlayerPageProps {
  codeOverride?: string;
  isolated?: boolean;
  onPlayerIdentified?: (playerId: string) => void;
}

const TEAM_MAP = Object.fromEntries(TEAMS.map((t) => [t.id, t]));
const AVATAR_MAP = Object.fromEntries(AVATARS.map((a) => [a.id, a]));

export const PlayerPage: React.FC<PlayerPageProps> = ({
  codeOverride,
  isolated = false,
  onPlayerIdentified,
}) => {
  const params = useParams();
  const code = (codeOverride ?? params.code ?? 'PITSTOP').toUpperCase();
  const storageKey = `pitstop_session_${code}${isolated ? '_demo' : ''}`;

  const socketRef = useRef<PitStopSocket | null>(null);
  const [snapshot, setSnapshot] = useState<ShowSnapshot | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(() =>
    localStorage.getItem(storageKey),
  );
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);

  // Join form
  const [nickname, setNickname] = useState(isolated ? 'Матвей_Demo' : '');
  const [avatarId, setAvatarId] = useState<AvatarId>('formula');
  const [joinError, setJoinError] = useState<string | null>(null);

  // Question answer state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [answeredQId, setAnsweredQId] = useState<string | null>(null);

  // Ask company / booster drawer
  const [askOpen, setAskOpen] = useState(false);
  const [askText, setAskText] = useState('');
  const [askReply, setAskReply] = useState<string | null>(null);

  // Lead / Prize form (152-FZ + 38-FZ)
  const [leadName, setLeadName] = useState('');
  const [leadContact, setLeadContact] = useState('');
  const [leadInterests, setLeadInterests] = useState<string[]>(['internship']);
  const [consentPd, setConsentPd] = useState(false); // MUST NOT be pre-checked (152-FZ)!
  const [consentMarketing, setConsentMarketing] = useState(false); // Separate 38-FZ!
  const [showPdText, setShowPdText] = useState(false);
  const [npsScore, setNpsScore] = useState<number>(10);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [submittedLead, setSubmittedLead] = useState<LeadRecord | null>(null);
  const [skippedPrize, setSkippedPrize] = useState(false);

  const [nowMs, setNowMs] = useState(Date.now());
  const clockOffsetRef = useRef(0);

  useEffect(() => {
    const iv = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    const sock = isolated ? createIsolatedSocket() : getSocket();
    socketRef.current = sock;

    const handleConnect = () => {
      const savedToken = localStorage.getItem(storageKey);
      if (savedToken) {
        sock.emit('player:reconnect', { code, sessionToken: savedToken }, (res) => {
          if (res.ok && res.data) {
            setSessionToken(res.data.player.sessionToken);
            setMyPlayerId(res.data.player.id);
            onPlayerIdentified?.(res.data.player.id);
            clockOffsetRef.current = res.data.snapshot.serverNow - Date.now();
            setSnapshot(res.data.snapshot);
          } else {
            localStorage.removeItem(storageKey);
            setSessionToken(null);
            setMyPlayerId(null);
            sock.emit('stage:subscribe', { code }, (subRes) => {
              if (subRes.ok && subRes.data) setSnapshot(subRes.data);
            });
          }
        });
      } else {
        sock.emit('stage:subscribe', { code }, (res) => {
          if (res.ok && res.data) {
            clockOffsetRef.current = res.data.serverNow - Date.now();
            setSnapshot(res.data);
          }
        });
      }
    };

    const onSnap = (snap: ShowSnapshot) => {
      if (snap.code !== code) return;
      clockOffsetRef.current = snap.serverNow - Date.now();
      setSnapshot(snap);
    };

    sock.on('show:snapshot', onSnap);
    sock.on('connect', handleConnect);
    if (sock.connected) handleConnect();

    return () => {
      sock.off('show:snapshot', onSnap);
      sock.off('connect', handleConnect);
      if (isolated) sock.disconnect();
    };
  }, [code, isolated, storageKey]);

  // Reset answer selection whenever question changes
  const curQId = snapshot?.currentQuestion?.id ?? null;
  useEffect(() => {
    if (curQId !== answeredQId) {
      setSelectedOption(null);
      setSelectedLine(null);
    }
  }, [curQId, answeredQId]);

  const me: PlayerState | null = useMemo(() => {
    if (!snapshot || !myPlayerId) return null;
    return snapshot.players.find((p) => p.id === myPlayerId) ?? null;
  }, [snapshot, myPlayerId]);

  // If show was reset cleanly and player disappeared, return to join form
  useEffect(() => {
    if (snapshot && myPlayerId && !me && snapshot.phase === 'lobby') {
      localStorage.removeItem(storageKey);
      setSessionToken(null);
      setMyPlayerId(null);
      setSubmittedLead(null);
      setSkippedPrize(false);
    }
  }, [snapshot, myPlayerId, me, storageKey]);

  const remainingSec = useMemo(() => {
    if (!snapshot?.phaseEndsAt) return null;
    return Math.max(0, Math.ceil((snapshot.phaseEndsAt - (nowMs + clockOffsetRef.current)) / 1000));
  }, [snapshot?.phaseEndsAt, nowMs]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const sock = socketRef.current;
    if (!sock) return;
    const clean = nickname.trim();
    if (clean.length < 2) {
      setJoinError('Введите ник (минимум 2 символа)');
      return;
    }
    setJoinError(null);
    sock.emit('player:join', { code, nickname: clean, avatarId }, (res) => {
      if (res.ok && res.data) {
        localStorage.setItem(storageKey, res.data.player.sessionToken);
        setSessionToken(res.data.player.sessionToken);
        setMyPlayerId(res.data.player.id);
        onPlayerIdentified?.(res.data.player.id);
        setSnapshot(res.data.snapshot);
      } else {
        setJoinError(res.error ?? 'Ошибка входа');
      }
    });
  };

  const handleOptionAnswer = (optionId: string) => {
    if (!socketRef.current || !sessionToken || !snapshot?.currentQuestion) return;
    if (answeredQId === snapshot.currentQuestion.id) return;
    setSelectedOption(optionId);
    setAnsweredQId(snapshot.currentQuestion.id);
    socketRef.current.emit(
      'player:answer',
      { code, sessionToken, questionId: snapshot.currentQuestion.id, optionId },
      () => {},
    );
  };

  const handleBugLineAnswer = (lineIndex: number) => {
    if (!socketRef.current || !sessionToken || !snapshot?.currentQuestion) return;
    if (answeredQId === snapshot.currentQuestion.id) return;
    setSelectedLine(lineIndex);
    setAnsweredQId(snapshot.currentQuestion.id);
    socketRef.current.emit(
      'player:answer',
      { code, sessionToken, questionId: snapshot.currentQuestion.id, lineIndex },
      () => {},
    );
  };

  const handleArmBooster = () => {
    if (!socketRef.current || !sessionToken) return;
    socketRef.current.emit('player:arm_booster', { code, sessionToken }, () => {});
  };

  const handleAskExpert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current || !sessionToken || askText.trim().length < 3) return;
    socketRef.current.emit('player:ask_expert', { code, sessionToken, text: askText }, (res) => {
      if (res.ok && res.data) {
        setAskReply(res.data.autoReply);
        setAskText('');
      }
    });
  };

  const handlePlaceBet = (targetPlayerId: string) => {
    if (!socketRef.current || !sessionToken) return;
    socketRef.current.emit('player:place_bet', { code, sessionToken, targetPlayerId }, () => {});
  };

  const toggleInterest = (id: string) => {
    setLeadInterests((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current || !sessionToken) return;
    if (!consentPd) {
      setLeadError('Отметьте согласие на обработку ПД (требование 152-ФЗ)');
      return;
    }
    setLeadError(null);
    socketRef.current.emit(
      'player:submit_lead',
      {
        code,
        sessionToken,
        lead: {
          name: leadName,
          contact: leadContact,
          interests: leadInterests,
          consentPd,
          consentMarketing,
          npsScore,
        },
      },
      (res) => {
        if (res.ok && res.data) {
          setSubmittedLead(res.data.lead);
        } else {
          setLeadError(res.error ?? 'Не удалось сохранить заявку');
        }
      },
    );
  };

  const myTeam = me ? TEAM_MAP[me.teamId] : null;
  const accent = snapshot?.branding.accentColor ?? '#06B6D4';

  // ================= JOIN SCREEN =================
  if (!me) {
    return (
      <div className={`racing-grid-bg flex flex-col justify-center p-4 ${isolated ? 'h-full overflow-y-auto' : 'min-h-screen'}`}>
        <div className="glass-panel mx-auto w-full max-w-md rounded-3xl p-5 shadow-2xl">
          <div className="text-center">
            <span className="inline-block rounded-full bg-cyan-500/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-cyan-300">
              {snapshot?.branding.companyName ?? 'ПитСтоп'} · Комната {code}
            </span>
            <h1 className="mt-2 text-2xl font-black text-white">Выход на старт!</h1>
            <p className="mt-1 text-xs text-slate-400">
              Без регистрации и установки · просто выберите ник и болид
            </p>
          </div>

          <form onSubmit={handleJoin} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">
                Ваш ник в гонке
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Например: TurboDev"
                maxLength={22}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-base font-bold text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">
                Выберите аватар
              </label>
              <div className="grid grid-cols-4 gap-2">
                {AVATARS.map((av) => {
                  const active = avatarId === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarId(av.id)}
                      className={`flex flex-col items-center rounded-xl border p-2 transition ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/20 scale-105'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                      }`}
                    >
                      <span className="text-2xl">{av.icon}</span>
                      <span className="mt-0.5 text-[10px] font-semibold text-slate-300">{av.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {joinError && (
              <div className="rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-300">
                {joinError}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl py-3.5 text-sm font-black uppercase tracking-wider text-slate-950 shadow-xl transition hover:brightness-110 active:scale-[0.98]"
              style={{ background: `linear-gradient(135deg, ${accent}, #3B82F6)` }}
            >
              Занять место на трассе →
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ================= ACTIVE CONTROLLER SCREEN =================
  const isFinalist = snapshot?.duelFinalistIds.includes(me.id) ?? false;
  const alreadyAnswered = snapshot?.currentQuestion?.id === answeredQId;

  return (
    <div className={`racing-grid-bg flex flex-col ${isolated ? 'h-full overflow-y-auto' : 'min-h-screen'}`}>
      {/* Persistent Player Status Bar */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/90 px-3 py-2.5 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
              style={{ backgroundColor: `${myTeam?.color}28`, border: `1.5px solid ${myTeam?.color}` }}
            >
              {AVATAR_MAP[me.avatarId]?.icon}
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                <span>{me.nickname}</span>
                {me.streak >= 3 && (
                  <span className="inline-flex items-center rounded bg-amber-500/20 px-1 text-[10px] font-black text-amber-300">
                    <Flame className="h-3 w-3" /> ×1.5
                  </span>
                )}
              </div>
              <div className="text-[11px] font-bold" style={{ color: myTeam?.color }}>
                {myTeam?.emoji} {myTeam?.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-right">
            <div>
              <div className="font-mono text-sm font-black text-white">{me.score} очк.</div>
              <div className="font-mono text-[11px] font-bold text-cyan-300">Место #{me.rank}</div>
            </div>
            {snapshot?.phase !== 'podium' && (
              <button
                type="button"
                onClick={() => setAskOpen(true)}
                className={`flex flex-col items-center rounded-xl border px-2 py-1 text-[10px] font-extrabold transition ${
                  me.hasBooster && !me.boosterUsed
                    ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                    : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{me.hasBooster && !me.boosterUsed ? 'Бустер ×2' : 'Вопрос'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Mobile Content */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-3.5">
        {/* LOBBY WAITING */}
        {snapshot?.phase === 'lobby' && (
          <div className="glass-panel rounded-3xl p-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 text-3xl">
              {AVATAR_MAP[me.avatarId]?.icon}
            </div>
            <h2 className="mt-3 text-xl font-black text-white">Вы на стартовой решётке!</h2>
            <p className="mt-1 text-xs text-slate-300">
              Ваша команда: <strong style={{ color: myTeam?.color }}>{myTeam?.name}</strong>. Смотрите на большой экран — шоу запустится автоматически!
            </p>
            {remainingSec !== null && (
              <div className="mt-4 rounded-2xl border border-cyan-400/35 bg-cyan-500/15 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  Старт гонки через
                </div>
                <div className="font-mono text-3xl font-black text-white">{remainingSec} с</div>
              </div>
            )}
            {!me.hasBooster && (
              <button
                type="button"
                onClick={() => setAskOpen(true)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-2.5 text-xs font-extrabold text-amber-300"
              >
                <Zap className="h-4 w-4" /> Задать вопрос компании → получить Бустер ×2
              </button>
            )}
          </div>
        )}

        {/* COUNTDOWN / STAGE INTRO */}
        {(snapshot?.phase === 'countdown' || snapshot?.phase === 'stage_intro') && (
          <div className="glass-panel rounded-3xl p-6 text-center">
            <Sparkles className="mx-auto h-10 w-10 animate-pulse text-cyan-400" />
            <h2 className="mt-3 text-2xl font-black text-white">{snapshot.currentRoundTitle}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {snapshot.currentRoundSubtitle}
            </p>
            <div className="mt-4 text-xs font-bold uppercase tracking-widest text-amber-300">
              Приготовьте пальцы!
            </div>
          </div>
        )}

        {/* ACTIVE QUESTION */}
        {snapshot?.phase === 'question' && snapshot.currentQuestion && (
          <div className="space-y-3">
            {/* Non-finalist cheer screen during Top-5 Duel */}
            {snapshot.currentQuestion.kind === 'duel' && !isFinalist ? (
              <div className="glass-panel rounded-3xl p-6 text-center">
                <Trophy className="mx-auto h-10 w-10 text-amber-400" />
                <h3 className="mt-2 text-lg font-black text-white">Идёт Дуэль Топ-5!</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Пятёрка лидеров отвечает на решающий вопрос прямо сейчас. Смотрите за битвой на большом экране!
                </p>
                {me.betTargetPlayerId && (
                  <div className="mt-4 rounded-xl border border-amber-400/35 bg-amber-400/15 p-3 text-xs font-bold text-amber-200">
                    Ваша ставка:{' '}
                    <span className="text-white">
                      {snapshot.players.find((p) => p.id === me.betTargetPlayerId)?.nickname ?? 'Чемпион'}
                    </span>{' '}
                    (+150 очк. при победе!)
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-extrabold text-cyan-300">
                    {snapshot.currentQuestion.roundTitle}
                  </span>
                  <span
                    className={`rounded-lg px-2.5 py-1 font-mono text-sm font-black ${
                      remainingSec !== null && remainingSec <= 5
                        ? 'animate-pulse bg-rose-500 text-white'
                        : 'bg-slate-900 text-cyan-300'
                    }`}
                  >
                    {remainingSec ?? 0} с
                  </span>
                </div>

                {/* Booster arm toggle in Finale */}
                {snapshot.currentQuestion.roundIndex >= 4 && me.hasBooster && !me.boosterUsed && !alreadyAnswered && (
                  <button
                    type="button"
                    onClick={handleArmBooster}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-black uppercase tracking-wider transition ${
                      me.boosterArmed
                        ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-lg'
                        : 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                    {me.boosterArmed ? 'Бустер ×2 АКТИВИРОВАН на этот вопрос!' : 'Включить Бустер ×2 на этот вопрос'}
                  </button>
                )}

                <div className="glass-panel rounded-2xl p-3.5">
                  <p className="text-sm font-bold leading-snug text-white">
                    {snapshot.currentQuestion.prompt}
                  </p>
                </div>

                {snapshot.currentQuestion.kind === 'find_bug' && snapshot.currentQuestion.codeLines ? (
                  <CodeBugViewer
                    language={snapshot.currentQuestion.codeLanguage}
                    lines={snapshot.currentQuestion.codeLines}
                    interactive={!alreadyAnswered}
                    selectedLine={selectedLine}
                    onSelectLine={handleBugLineAnswer}
                    compact
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {snapshot.currentQuestion.options?.map((opt, idx) => {
                      const badges = ['A', 'B', 'C', 'D'];
                      const badgeCols = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'];
                      const isPicked = selectedOption === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={alreadyAnswered}
                          onClick={() => handleOptionAnswer(opt.id)}
                          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.98] ${
                            isPicked
                              ? 'border-cyan-400 bg-cyan-500/25 ring-2 ring-cyan-400/40'
                              : alreadyAnswered
                                ? 'border-slate-800 bg-slate-900/40 opacity-55'
                                : 'border-white/15 bg-slate-900/90 hover:border-cyan-400/60'
                          }`}
                        >
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-base font-black text-slate-950"
                            style={{ backgroundColor: badgeCols[idx % 4] }}
                          >
                            {badges[idx]}
                          </span>
                          <span className="text-sm font-bold text-white">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {alreadyAnswered && (
                  <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/15 py-2.5 text-center text-xs font-bold text-cyan-200">
                    ✓ Ответ принят! Ждём остальных и смотрим обгоны на экране...
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* REVEAL FEEDBACK */}
        {snapshot?.phase === 'reveal' && snapshot.reveal && (
          <div className="glass-panel rounded-3xl p-5 text-center">
            {me.lastAnswerCorrect ? (
              <>
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
                <h3 className="mt-2 text-2xl font-black text-emerald-300">
                  Верно! +{me.lastPointsDelta} очк.
                </h3>
              </>
            ) : (
              <>
                <XCircle className="mx-auto h-12 w-12 text-rose-400" />
                <h3 className="mt-2 text-xl font-black text-rose-300">
                  {me.lastPointsDelta > 0 ? `Командный бонус +${me.lastPointsDelta} очк.` : 'Мимо в этот раз'}
                </h3>
              </>
            )}

            <div className="mt-2 flex items-center justify-center gap-3 font-mono text-xs font-bold text-slate-300">
              <span>Счёт: {me.score}</span>
              <span>·</span>
              <span>Место: #{me.rank}</span>
              {me.prevRank - me.rank > 0 && (
                <span className="text-emerald-400">▲ +{me.prevRank - me.rank}</span>
              )}
            </div>

            <p className="mt-3 rounded-xl bg-slate-900/90 p-3 text-left text-xs leading-relaxed text-slate-300">
              💡 {snapshot.reveal.explanation}
            </p>
          </div>
        )}

        {/* BETTING PHASE */}
        {snapshot?.phase === 'betting' && (
          <div className="glass-panel rounded-3xl p-5 text-center">
            {isFinalist ? (
              <>
                <Trophy className="mx-auto h-12 w-12 text-amber-400" />
                <h3 className="mt-2 text-xl font-black text-white">Вы в Дуэли Топ-5!</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Весь зал сейчас ставит на победителя — готовьтесь к 2 решающим вопросам!
                </p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-black text-white">Ставка на чемпиона Топ-5!</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Угадайте победителя и получите +150 бонусных очков ({remainingSec ?? 0}с)
                </p>
                <div className="mt-3 space-y-2">
                  {snapshot.duelFinalistIds.map((fid, idx) => {
                    const p = snapshot.players.find((x) => x.id === fid);
                    if (!p) return null;
                    const picked = me.betTargetPlayerId === fid;
                    return (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => handlePlaceBet(fid)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                          picked
                            ? 'border-amber-400 bg-amber-400/20 text-white'
                            : 'border-white/10 bg-slate-900/80 text-slate-200 hover:border-amber-400/50'
                        }`}
                      >
                        <span className="text-sm font-bold">
                          #{idx + 1} {AVATAR_MAP[p.avatarId]?.icon} {p.nickname}
                        </span>
                        <span className="font-mono text-xs text-cyan-300">{p.score} очк.</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* PODIUM -> CLAIM PRIZE FORM (152-FZ + 38-FZ) */}
        {snapshot?.phase === 'podium' && (
          <div className="glass-panel rounded-3xl p-4">
            {submittedLead ? (
              <div className="py-3 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                  <Gift className="h-8 w-8" />
                </div>
                <h3 className="mt-3 text-xl font-black text-white">Приз закреплён за вами!</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Покажите этот экран на стенде <strong>«{snapshot.branding.companyName}»</strong>:
                </p>
                <div className="mt-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-left text-xs">
                  <div className="font-extrabold text-emerald-300">{snapshot.branding.prizeTitle}</div>
                  <div className="mt-1 text-slate-200">Участник: {submittedLead.name} (#{submittedLead.rank}, {submittedLead.gameScore} очк.)</div>
                  <div className="text-slate-400">Контакт: {submittedLead.contact}</div>
                </div>
              </div>
            ) : skippedPrize ? (
              <div className="py-4 text-center">
                <Trophy className="mx-auto h-10 w-10 text-amber-400" />
                <h3 className="mt-2 text-lg font-black text-white">Спасибо за игру!</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Ваш результат (#{me.rank}, {me.score} очк.) засчитан анонимно без сбора контакта.
                </p>
                <button
                  type="button"
                  onClick={() => setSkippedPrize(false)}
                  className="mt-3 text-xs font-bold text-cyan-300 underline"
                >
                  Передумал — хочу забрать приз
                </button>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="space-y-2">
                <div className="rounded-xl bg-gradient-to-r from-cyan-500/20 to-blue-600/20 px-3 py-2 text-center">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                    Финиш: #{me.rank} · {me.score} очк.
                  </div>
                  <div className="text-sm font-black text-white">
                    🎁 {snapshot.branding.prizeTitle}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <input
                    id="lead-name"
                    name="name"
                    type="text"
                    required
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Ваше имя * (например: Иван Петров)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                  <input
                    id="lead-contact"
                    name="contact"
                    type="text"
                    required
                    value={leadContact}
                    onChange={(e) => setLeadContact(e.target.value)}
                    placeholder="Telegram или Email * (@username)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                    Что вам интересно?
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {INTEREST_OPTIONS.map((opt) => {
                      const active = leadInterests.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleInterest(opt.id)}
                          className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
                            active
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-slate-700 bg-slate-900 text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="shrink-0 text-[10px] font-bold text-slate-300">Оценка (NPS):</span>
                  <input
                    id="lead-nps"
                    type="range"
                    min={0}
                    max={10}
                    value={npsScore}
                    onChange={(e) => setNpsScore(Number(e.target.value))}
                    className="flex-1 accent-cyan-400"
                  />
                  <span className="w-10 text-right font-mono text-xs font-bold text-cyan-300">{npsScore}/10</span>
                </div>

                {/* SEPARATE NON-PRECHECKED CONSENTS (152-FZ & 38-FZ) */}
                <div className="space-y-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 p-2 text-[10px]">
                  <label className="flex cursor-pointer items-start gap-2">
                    <input
                      id="consent-pd"
                      type="checkbox"
                      checked={consentPd}
                      onChange={(e) => setConsentPd(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-cyan-400"
                    />
                    <span className="leading-snug text-slate-200">
                      Даю отдельное <strong>согласие на обработку ПД (152-ФЗ)</strong> оператору «{snapshot.branding.companyName}».{' '}
                      <button
                        type="button"
                        onClick={() => setShowPdText((v) => !v)}
                        className="text-cyan-300 underline"
                      >
                        {showPdText ? 'скрыть' : 'текст'}
                      </button>
                    </span>
                  </label>
                  {showPdText && (
                    <p className="rounded-lg bg-slate-950/90 p-2 text-[10px] leading-relaxed text-slate-400">
                      Оператор ПД: «{snapshot.branding.companyName}». Обработка по поручению: платформа «ПитСтоп» (серверы в РФ, ч. 3 ст. 6 и ч. 5 ст. 18 152-ФЗ). Перечень данных: имя, контакт, интересы, игровая активность. Согласие может быть отозвано в любой момент.
                    </p>
                  )}

                  <label className="flex cursor-pointer items-start gap-2 border-t border-slate-800 pt-1.5">
                    <input
                      id="consent-mkt"
                      type="checkbox"
                      checked={consentMarketing}
                      onChange={(e) => setConsentMarketing(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-cyan-400"
                    />
                    <span className="leading-snug text-slate-300">
                      Согласен на рассылку о стажировках и митапах <strong>(38-ФЗ, необязательно)</strong>.
                    </span>
                  </label>
                </div>

                {leadError && (
                  <div className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300">
                    {leadError}
                  </div>
                )}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg"
                  style={{ background: `linear-gradient(135deg, ${accent}, #10B981)` }}
                >
                  <ShieldCheck className="h-4 w-4" /> Забрать приз
                </button>

                <button
                  type="button"
                  onClick={() => setSkippedPrize(true)}
                  className="w-full py-0.5 text-center text-[11px] font-semibold text-slate-400 hover:text-slate-200"
                >
                  Пропустить (остаться анонимным)
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      {/* Autonomous "Question to Company" Modal -> Grants Booster x2! */}
      {askOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:items-center">
          <div className="glass-panel w-full max-w-md rounded-3xl border-cyan-400/40 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">
                💬 Вопрос компании «{snapshot?.branding.companyName}»
              </h3>
              <button
                type="button"
                onClick={() => {
                  setAskOpen(false);
                  setAskReply(null);
                }}
                className="text-xs font-bold text-slate-400 hover:text-white"
              >
                Закрыть
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              За первый вопрос вы мгновенно получите <strong className="text-amber-300">Бустер ×2</strong> для финала «Большой заезд»!
            </p>

            {askReply ? (
              <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-3.5 text-xs leading-relaxed text-emerald-200">
                ⚡ {askReply}
              </div>
            ) : (
              <form onSubmit={handleAskExpert} className="mt-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Как попасть к вам на стажировку?',
                    'Какой стек используется в продакшне?',
                    'Есть ли удалёнка для джунов?',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAskText(preset)}
                      className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={askText}
                  onChange={(e) => setAskText(e.target.value)}
                  placeholder="Напишите свой вопрос (анонимно под ником)..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-black uppercase text-slate-950"
                >
                  <Send className="h-3.5 w-3.5" /> Отправить и получить Бустер ×2
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
