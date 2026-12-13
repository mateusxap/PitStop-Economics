import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Check,
  Download,
  Flame,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  INTEREST_OPTIONS,
  TIMING_PRESETS,
  type EventAnalytics,
  type EventConfig,
  type LeadSegment,
  type TimingPresetKey,
} from '@pitstop/shared';
import { BrandLogo } from '../components/BrandLogo';
import { api } from '../lib/api';

const BRAND_SWATCHES = [
  { label: 'Циан', accent: '#06B6D4', secondary: '#3B82F6' },
  { label: 'Сбер-Зелёный', accent: '#10B981', secondary: '#059669' },
  { label: 'Т-Золотой', accent: '#F59E0B', secondary: '#EA580C' },
  { label: 'Альфа-Красный', accent: '#EF4444', secondary: '#DC2626' },
  { label: 'VK-Синий', accent: '#3B82F6', secondary: '#6366F1' },
  { label: 'Неон-Пурпур', accent: '#A855F7', secondary: '#EC4899' },
];

const SEGMENT_BADGE: Record<LeadSegment, { label: string; cls: string }> = {
  hot: { label: '🔥 Горячий', cls: 'border-rose-400/40 bg-rose-500/20 text-rose-200' },
  warm: { label: '☀️ Тёплый', cls: 'border-amber-400/40 bg-amber-500/20 text-amber-200' },
  cold: { label: '❄️ Холодный', cls: 'border-sky-400/40 bg-sky-500/20 text-sky-200' },
};

const INTEREST_MAP = Object.fromEntries(INTEREST_OPTIONS.map((i) => [i.id, i.label]));

export const AdminPage: React.FC = () => {
  const [tab, setTab] = useState<'analytics' | 'config'>('analytics');
  const [code] = useState('PITSTOP');
  const [event, setEvent] = useState<EventConfig | null>(null);
  const [analytics, setAnalytics] = useState<EventAnalytics | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [evRes, anRes] = await Promise.all([api.getEvent(code), api.getAnalytics(code)]);
      setEvent(evRes.event);
      setAnalytics(anRes.analytics);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void loadAll();
    const iv = setInterval(() => {
      void api.getAnalytics(code).then((r) => setAnalytics(r.analytics)).catch(() => {});
    }, 3000);
    return () => clearInterval(iv);
  }, [code]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setSaving(true);
    try {
      const res = await api.updateEvent(code, event);
      setEvent(res.event);
      setSavedToast('Изменения мгновенно применены на экране-сцене и телефонах!');
      setTimeout(() => setSavedToast(null), 3200);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async (clearLeads: boolean) => {
    if (clearLeads && !window.confirm('Точно удалить все собранные контакты (лиды) и сбросить шоу?')) {
      return;
    }
    await api.resetEvent(code, clearLeads);
    await loadAll();
    setSavedToast(clearLeads ? 'Шоу и тестовые лиды очищены' : 'Шоу сброшено в лобби (лиды сохранены)');
    setTimeout(() => setSavedToast(null), 3000);
  };

  return (
    <div className="racing-grid-bg min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Header */}
        <header className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5">
          <div className="flex items-center gap-4">
            <BrandLogo
              companyName={event?.branding.companyName}
              logoText={event?.branding.logoText}
              accentColor={event?.branding.accentColor}
            />
            <span className="hidden rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 md:inline-block">
              Кабинет организатора (B2B SaaS)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/demo"
              className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-2 text-xs font-extrabold text-cyan-300 hover:bg-cyan-500/25"
            >
              Демо (1 экран)
            </Link>
            <Link
              to={`/stage/${code}`}
              className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
            >
              <Monitor className="h-3.5 w-3.5 text-cyan-400" /> Экран-сцена
            </Link>
            <Link
              to="/"
              className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
            >
              На главную
            </Link>
          </div>
        </header>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border border-white/10 bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setTab('analytics')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                tab === 'analytics'
                  ? 'bg-cyan-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BarChart3 className="h-4 w-4" /> Аналитика и скоринг лидов
            </button>
            <button
              type="button"
              onClick={() => setTab('config')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                tab === 'config'
                  ? 'bg-cyan-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Palette className="h-4 w-4" /> Конфигуратор и брендирование
            </button>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={api.leadsCsvUrl(code)}
              download
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" /> Экспорт лидов CSV (Excel)
            </a>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="rounded-xl border border-white/10 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
              title="Обновить данные"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {savedToast && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200">
            <Check className="h-4 w-4" /> {savedToast}
          </div>
        )}

        {/* ================= TAB 1: ANALYTICS & SCORING ================= */}
        {tab === 'analytics' && analytics && (
          <div className="space-y-5">
            {/* KPI Row */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                {
                  label: 'Подключились к игре',
                  val: String(analytics.totalPlayers),
                  sub: `${analytics.humanPlayers} живых · ${analytics.botPlayers} ботов`,
                  color: 'text-white',
                },
                {
                  label: 'Собрано контактов (152-ФЗ)',
                  val: String(analytics.leadsCollected),
                  sub: `Конверсия ${analytics.conversionToLeadPct}%`,
                  color: 'text-emerald-400',
                },
                {
                  label: 'Горячие лиды (индекс ≥70)',
                  val: String(analytics.segmentCounts.hot),
                  sub: `Тёплых: ${analytics.segmentCounts.warm} · Хол.: ${analytics.segmentCounts.cold}`,
                  color: 'text-rose-400',
                },
                {
                  label: 'Согласие на рассылку (38-ФЗ)',
                  val: `${analytics.marketingConsentPct}%`,
                  sub: `${analytics.marketingConsentCount} из ${analytics.leadsCollected} контактов`,
                  color: 'text-cyan-300',
                },
                {
                  label: 'Средняя оценка (NPS)',
                  val: analytics.avgNps !== null ? `${analytics.avgNps} / 10` : '—',
                  sub: `Вопросов компании: ${analytics.expertQuestionsCount}`,
                  color: 'text-amber-300',
                },
              ].map((kpi) => (
                <div key={kpi.label} className="glass-panel rounded-2xl p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {kpi.label}
                  </div>
                  <div className={`mt-1 font-mono text-2xl font-black ${kpi.color}`}>{kpi.val}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{kpi.sub}</div>
                </div>
              ))}
            </div>

            {/* Funnel + Interests */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-cyan-300">
                  Воронка вовлечения мероприятия
                </h3>
                <div className="mt-4 space-y-3">
                  {[
                    { label: 'Подключились по QR', val: analytics.totalPlayers, col: '#06B6D4' },
                    { label: 'Участвовали в пит-стопах', val: analytics.playedPitstop1, col: '#3B82F6' },
                    { label: 'Дошли до финала «Большой заезд»', val: analytics.reachedFinale, col: '#8B5CF6' },
                    { label: 'Оставили контакт + согласие 152-ФЗ', val: analytics.leadsCollected, col: '#10B981' },
                    { label: 'Дали отдельное согласие на рассылку (38-ФЗ)', val: analytics.marketingConsentCount, col: '#F59E0B' },
                  ].map((row) => {
                    const base = Math.max(1, analytics.totalPlayers);
                    const pct = Math.round((row.val / base) * 100);
                    return (
                      <div key={row.label}>
                        <div className="mb-1 flex justify-between text-xs font-bold">
                          <span className="text-slate-200">{row.label}</span>
                          <span className="font-mono text-white">
                            {row.val} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, pct)}%`, backgroundColor: row.col }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-5 lg:col-span-5">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  Интересы собранной аудитории
                </h3>
                {Object.keys(analytics.interestCounts).length === 0 ? (
                  <p className="mt-4 text-xs leading-relaxed text-slate-400">
                    Запустите шоу (например, в «Демо на 1 экране») и дойдите до пьедестала — здесь автоматически появятся интересы, скоринг лидов и реальная выгрузка для HR!
                  </p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {Object.entries(analytics.interestCounts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([id, cnt]) => (
                        <div key={id} className="flex items-center justify-between rounded-xl bg-slate-900/80 px-3 py-2 text-xs">
                          <span className="font-bold text-slate-200">{INTEREST_MAP[id] ?? id}</span>
                          <span className="rounded-lg bg-cyan-500/20 px-2 py-0.5 font-mono font-extrabold text-cyan-300">
                            {cnt} чел.
                          </span>
                        </div>
                      ))}
                  </div>
                )}

                <div className="mt-5 flex gap-2 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => void handleReset(false)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Сбросить шоу
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleReset(true)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-500/15 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                  >
                    Очистить всё + лиды
                  </button>
                </div>
              </div>
            </div>

            {/* Leads Scoring Table */}
            <div className="glass-panel overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-rose-400" />
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                    Размеченная база лидов со скорингом ({analytics.leads.length})
                  </h3>
                </div>
                <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> 152-ФЗ и 38-ФЗ разделены
                </span>
              </div>

              {analytics.leads.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  Пока нет собранных контактов. Пройдите короткое 3-минутное демо-шоу, чтобы увидеть скоринг в действии!
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Участник</th>
                        <th className="px-4 py-3">Контакт</th>
                        <th className="px-4 py-3">Сегмент</th>
                        <th className="px-4 py-3">Скоринг</th>
                        <th className="px-4 py-3">Интересы</th>
                        <th className="px-4 py-3">Игра</th>
                        <th className="px-4 py-3">Согласия</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {[...analytics.leads]
                        .sort((a, b) => b.engagementIndex - a.engagementIndex)
                        .map((l) => {
                        const badge = SEGMENT_BADGE[l.segment];
                        return (
                          <tr key={l.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <div className="font-bold text-white">{l.name}</div>
                              <div className="text-[11px] text-slate-400">
                                @{l.nickname} {l.isBot ? '· демо-бот' : '· живой участник'}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-cyan-300">{l.contact}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-block rounded-lg border px-2 py-0.5 font-extrabold ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-800">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                                    style={{ width: `${l.engagementIndex}%` }}
                                  />
                                </div>
                                <span className="font-mono font-bold text-white">{l.engagementIndex}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {l.interests.map((id) => (
                                  <span key={id} className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
                                    {INTEREST_MAP[id] ?? id}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-300">
                              #{l.rank} · {l.gameScore} очк. ({l.correctCount}/{l.answeredCount})
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex gap-1.5 text-[10px] font-bold">
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                                  152-ФЗ ✓
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 ${
                                    l.consentMarketing
                                      ? 'bg-cyan-500/20 text-cyan-300'
                                      : 'bg-slate-800 text-slate-500'
                                  }`}
                                >
                                  38-ФЗ {l.consentMarketing ? '✓' : '—'}
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: CONFIGURATOR & LIVE REBRANDING ================= */}
        {tab === 'config' && event && (
          <form onSubmit={handleSaveConfig} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="glass-panel space-y-4 rounded-2xl p-5 lg:col-span-6">
              <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-cyan-300">
                <Sparkles className="h-4 w-4" /> Брендирование под компанию (применяется мгновенно!)
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-300">Название компании</label>
                  <input
                    type="text"
                    value={event.branding.companyName}
                    onChange={(e) =>
                      setEvent({
                        ...event,
                        branding: { ...event.branding, companyName: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-300">Монограмма (2–3 б.)</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={event.branding.logoText}
                    onChange={(e) =>
                      setEvent({
                        ...event,
                        branding: { ...event.branding, logoText: e.target.value.toUpperCase() },
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm font-bold text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">Тема лекции / мероприятия</label>
                <input
                  type="text"
                  value={event.branding.eventTitle}
                  onChange={(e) =>
                    setEvent({
                      ...event,
                      branding: { ...event.branding, eventTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-300">Фирменный цвет бренда</label>
                <div className="flex flex-wrap gap-2">
                  {BRAND_SWATCHES.map((sw) => (
                    <button
                      key={sw.label}
                      type="button"
                      onClick={() =>
                        setEvent({
                          ...event,
                          branding: {
                            ...event.branding,
                            accentColor: sw.accent,
                            secondaryColor: sw.secondary,
                          },
                        })
                      }
                      className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                        event.branding.accentColor === sw.accent
                          ? 'border-white bg-slate-800 text-white'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: sw.accent }} />
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">Главный приз (до 4 000 ₽ по НК РФ)</label>
                <input
                  type="text"
                  value={event.branding.prizeTitle}
                  onChange={(e) =>
                    setEvent({
                      ...event,
                      branding: { ...event.branding, prizeTitle: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-900/90 p-3 text-xs font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={event.autopilot}
                    onChange={(e) => setEvent({ ...event, autopilot: e.target.checked })}
                    className="h-4 w-4 accent-cyan-400"
                  />
                  Автопилот шоу (без ведущего)
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-900/90 p-3 text-xs font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={event.autoFillBots}
                    onChange={(e) => setEvent({ ...event, autoFillBots: e.target.checked })}
                    className="h-4 w-4 accent-cyan-400"
                  />
                  Авто-боты до 12 гонщиков
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-900/90 p-3 text-xs font-bold text-slate-200 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={event.showSubtitles ?? true}
                    onChange={(e) => setEvent({ ...event, showSubtitles: e.target.checked })}
                    className="h-4 w-4 accent-cyan-400"
                  />
                  Показывать субтитры диктора сверху экрана (озвучка голосом работает независимо)
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">Режим таймингов</label>
                <select
                  value={event.timingPreset}
                  onChange={(e) =>
                    setEvent({ ...event, timingPreset: e.target.value as TimingPresetKey })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                >
                  {Object.entries(TIMING_PRESETS).map(([k, p]) => (
                    <option key={k} value={k}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 py-3 text-sm font-black text-slate-950 shadow-xl hover:bg-cyan-300"
              >
                <Save className="h-4 w-4" /> {saving ? 'Сохраняем...' : 'Применить настройки на лету'}
              </button>
            </div>

            {/* Right: Loaded Show Program Summary */}
            <div className="glass-panel rounded-2xl p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-amber-300">
                  <Users className="h-4 w-4" /> Программа шоу «Забег» ({event.questions.length} вопросов)
                </span>
              </div>
              <div className="mt-3 max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
                {event.questions.map((q, idx) => (
                  <div key={q.id} className="rounded-xl border border-white/10 bg-slate-900/80 p-3">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-cyan-300">
                        #{idx + 1} · {q.roundTitle}
                      </span>
                      <span className="font-mono text-amber-300">
                        {q.basePoints} очк. {q.multiplier > 1 ? `×${q.multiplier}` : ''}
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={q.prompt}
                      onChange={(e) => {
                        const copy = [...event.questions];
                        copy[idx] = { ...copy[idx], prompt: e.target.value };
                        setEvent({ ...event, questions: copy });
                      }}
                      className="mt-1.5 w-full resize-none rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs leading-snug text-slate-100"
                    />
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
