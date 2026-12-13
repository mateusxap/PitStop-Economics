import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Columns2,
  Monitor,
  Radio,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export const LandingHub: React.FC = () => {
  const [roomCode, setRoomCode] = useState('PITSTOP');
  const navigate = useNavigate();

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = roomCode.trim().toUpperCase() || 'PITSTOP';
    navigate(`/play/${clean}`);
  };

  return (
    <div className="racing-grid-bg flex min-h-screen flex-col justify-between p-5 md:p-7">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <BrandLogo logoText="ПС" />
        <div className="flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-300">
          <Zap className="h-3.5 w-3.5" /> MVP · Автономный режим диктора
        </div>
      </header>

      <main className="mx-auto my-5 w-full max-w-6xl">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" /> B2B SaaS · Event-Tech & HR-Tech
          </div>
          <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight text-white md:text-5xl">
            Лекция — это гонка.{' '}
            <span className="whitespace-nowrap bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
              Пит&#8209;стопы — игра.
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 md:text-lg">
            Веб-платформа, которая превращает офлайн-мероприятие в автономное соревновательное шоу с диктором, гоночной трассой на проекторе, игровыми пультами в смартфонах и скорингом лидов по 152-ФЗ.
          </p>
        </div>

        {/* 4 Launchpad Mode Cards */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/demo"
            className="group glass-panel relative overflow-hidden rounded-3xl border-cyan-400/45 p-5 transition hover:-translate-y-1 hover:border-cyan-300"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-lg">
              <Columns2 className="h-6 w-6" />
            </div>
            <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[10px] font-black uppercase text-cyan-300">
              Рекомендуется для показа
            </span>
            <h2 className="mt-2 text-lg font-black text-white">Демо на 1 экране</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Экран-сцена + живой смартфон участника рядом. Запускается на автопилоте за 10 секунд!
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-extrabold text-cyan-300 group-hover:gap-2 transition-all">
              Открыть демо <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link
            to="/stage/PITSTOP"
            className="group glass-panel rounded-3xl p-5 transition hover:-translate-y-1 hover:border-blue-400/60"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-300">
              <Monitor className="h-6 w-6" />
            </div>
            <span className="rounded-md bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-300">
              Проектор зала 16:9
            </span>
            <h2 className="mt-2 text-lg font-black text-white">Экран-сцена</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Полноэкранная трасса с QR-кодом для подключения реальных телефонов жюри и зала.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-extrabold text-blue-300 group-hover:gap-2 transition-all">
              Запустить сцену <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link
            to="/admin"
            className="group glass-panel rounded-3xl p-5 transition hover:-translate-y-1 hover:border-emerald-400/60"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
              <BarChart3 className="h-6 w-6" />
            </div>
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
              HR и Маркетинг
            </span>
            <h2 className="mt-2 text-lg font-black text-white">Админка и лиды</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Конфигуратор бренда на лету, воронка, скоринг «Горячий / Тёплый / Холодный» и CSV.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-extrabold text-emerald-300 group-hover:gap-2 transition-all">
              Открыть кабинет <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link
            to="/speaker/PITSTOP"
            className="group glass-panel rounded-3xl p-5 transition hover:-translate-y-1 hover:border-amber-400/60"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
              <Radio className="h-6 w-6" />
            </div>
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
              Опционально
            </span>
            <h2 className="mt-2 text-lg font-black text-white">Пульт спикера</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Ручное управление, пауза, переключение Автопилота и вывод вопросов из зала на экран.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-extrabold text-amber-300 group-hover:gap-2 transition-all">
              Открыть пульт <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        </div>

        {/* Quick Mobile Player Join Strip */}
        <form
          onSubmit={handleJoinSubmit}
          className="glass-panel mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-cyan-300">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white">Войти как участник игры</div>
              <div className="text-xs text-slate-400">
                Введите код комнаты (по умолчанию PITSTOP) или отсканируйте QR на экране-сцене
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              className="w-32 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-center font-mono text-sm font-black uppercase tracking-widest text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-cyan-400 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-cyan-300"
            >
              Играть →
            </button>
          </div>
        </form>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-cyan-400" /> 45 реплик диктора (офлайн MP3)
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Раздельные согласия 152-ФЗ и 38-ФЗ
          </span>
        </div>
        <span>ННГУ им. Н. И. Лобачевского · Проект «ПитСтоп» (2026)</span>
      </footer>
    </div>
  );
};
