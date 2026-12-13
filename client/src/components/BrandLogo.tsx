import React from 'react';
import { Flag } from 'lucide-react';

interface BrandLogoProps {
  companyName?: string;
  logoText?: string;
  accentColor?: string;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  companyName,
  logoText = 'ПС',
  accentColor = '#06B6D4',
  compact = false,
}) => {
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className="relative flex items-center justify-center rounded-xl font-black tracking-tight text-slate-950 shadow-lg"
        style={{
          width: compact ? 36 : 44,
          height: compact ? 36 : 44,
          background: `linear-gradient(135deg, ${accentColor}, #3B82F6)`,
          boxShadow: `0 0 22px ${accentColor}55`,
        }}
      >
        <span className={compact ? 'text-sm' : 'text-base'}>{logoText}</span>
        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-950 text-cyan-400 ring-1 ring-white/20">
          <Flag className="h-2.5 w-2.5" />
        </span>
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-2">
          <span className={compact ? 'text-base font-extrabold tracking-tight text-white' : 'text-lg font-extrabold tracking-tight text-white'}>
            {companyName ?? 'ПитСтоп'}
          </span>
          {companyName && (
            <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              × ПитСтоп
            </span>
          )}
        </div>
        {!compact && (
          <div className="text-[11px] font-medium uppercase tracking-widest text-slate-400">
            Интерактивное шоу-гонка
          </div>
        )}
      </div>
    </div>
  );
};
