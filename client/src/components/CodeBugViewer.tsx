import React from 'react';
import { Bug, CheckCircle2, Code2 } from 'lucide-react';

interface CodeBugViewerProps {
  language?: string;
  lines: string[];
  interactive?: boolean;
  selectedLine?: number | null;
  correctBugLine?: number | null;
  optionCounts?: Record<string, number>;
  onSelectLine?: (index: number) => void;
  compact?: boolean;
}

export const CodeBugViewer: React.FC<CodeBugViewerProps> = ({
  language = 'python',
  lines,
  interactive = false,
  selectedLine = null,
  correctBugLine = null,
  optionCounts,
  onSelectLine,
  compact = false,
}) => {
  const revealed = correctBugLine !== null && correctBugLine !== undefined;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0B1120] shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/90" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/90" />
          <span className="ml-2 flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-400">
            <Code2 className="h-3.5 w-3.5 text-cyan-400" />
            service.{language === 'typescript' ? 'ts' : 'py'}
          </span>
        </div>
        {!compact && (
          <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
            Найди строку с багом
          </span>
        )}
      </div>

      <div className="divide-y divide-slate-800/60 p-1.5 font-mono">
        {lines.map((line, idx) => {
          const isBug = revealed && idx === correctBugLine;
          const isSelected = selectedLine === idx;
          const isWrongSelection = revealed && isSelected && !isBug;
          const votes = optionCounts?.[String(idx)];

          let rowStyle = 'border-transparent bg-transparent text-slate-200';
          if (isBug) {
            rowStyle = 'border-emerald-400 bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/50';
          } else if (isWrongSelection) {
            rowStyle = 'border-rose-500 bg-rose-500/20 text-rose-200';
          } else if (isSelected) {
            rowStyle = 'border-cyan-400 bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/40';
          } else if (interactive) {
            rowStyle = 'border-transparent hover:border-cyan-400/60 hover:bg-cyan-500/10 text-slate-200 cursor-pointer active:scale-[0.99]';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && onSelectLine?.(idx)}
              className={`group flex w-full items-start gap-2 rounded-lg border px-2.5 text-left transition-all ${
                compact ? 'py-1.5 text-[11px] leading-snug' : 'py-2.5 text-sm md:text-base'
              } ${rowStyle}`}
            >
              <span className="w-5 shrink-0 select-none pt-0.5 text-right text-[10px] font-bold text-slate-500">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className={`min-w-0 flex-1 ${compact ? 'whitespace-pre-wrap break-all' : 'overflow-x-auto whitespace-pre'}`}>
                {line}
              </span>
              {isBug && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 font-sans text-[10px] font-bold text-slate-950">
                  <Bug className="h-3 w-3" /> {compact ? 'БАГ' : 'БАГ ЗДЕСЬ'}
                </span>
              )}
              {isSelected && !revealed && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-cyan-400 px-1.5 py-0.5 font-sans text-[10px] font-bold text-slate-950">
                  <CheckCircle2 className="h-3 w-3" /> {!compact && 'Выбрано'}
                </span>
              )}
              {revealed && typeof votes === 'number' && votes > 0 && (
                <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                  {votes} отв.
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
