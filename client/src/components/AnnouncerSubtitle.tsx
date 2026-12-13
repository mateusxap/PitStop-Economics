import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CaptionsOff, Mic, Volume2 } from 'lucide-react';

interface AnnouncerSubtitleProps {
  caption: { text: string; speaking: boolean } | null;
  enabled?: boolean;
  compact?: boolean;
  onDisable?: () => void;
}

export const AnnouncerSubtitle: React.FC<AnnouncerSubtitleProps> = ({
  caption,
  enabled = true,
  compact = false,
  onDisable,
}) => {
  return (
    <AnimatePresence initial={false}>
      {enabled && caption && (
        <motion.div
          initial={{ opacity: 0, height: 0, marginBottom: 0 }}
          animate={{ opacity: 1, height: 'auto', marginBottom: 12 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="w-full overflow-hidden"
        >
          <div
            className={`flex items-center gap-3 rounded-xl border border-cyan-400/35 bg-slate-950/90 shadow-lg backdrop-blur-xl ${
              compact ? 'px-3 py-1.5' : 'px-4 py-2'
            }`}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow">
              {caption.speaking ? <Volume2 className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4" />}
            </div>
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-cyan-300">
                <span>Ведущий «ПитСтоп»</span>
                {caption.speaking && (
                  <span className="inline-flex items-end gap-0.5">
                    <span className="h-1.5 w-0.5 animate-bounce rounded-full bg-cyan-400" />
                    <span className="h-2.5 w-0.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:120ms]" />
                    <span className="h-1.5 w-0.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:240ms]" />
                  </span>
                )}
              </span>
              <p className={`min-w-0 flex-1 font-semibold leading-snug text-white ${compact ? 'text-xs' : 'text-sm'}`}>
                «{caption.text}»
              </p>
            </div>
            {onDisable && (
              <button
                type="button"
                onClick={onDisable}
                className="shrink-0 rounded-lg border border-white/10 bg-slate-900/80 p-1 text-slate-400 transition hover:border-white/25 hover:text-white"
                title="Скрыть субтитры диктора"
              >
                <CaptionsOff className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
