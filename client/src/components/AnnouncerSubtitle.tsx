import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic, Volume2 } from 'lucide-react';

interface AnnouncerSubtitleProps {
  caption: { text: string; speaking: boolean } | null;
  embedded?: boolean;
}

export const AnnouncerSubtitle: React.FC<AnnouncerSubtitleProps> = ({ caption, embedded = false }) => {
  return (
    <AnimatePresence>
      {caption && (
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          className={
            embedded
              ? 'pointer-events-none sticky bottom-2 z-40 mx-auto mt-2 w-[96%] max-w-2xl'
              : 'pointer-events-none fixed bottom-4 left-1/2 z-40 w-[92%] max-w-3xl -translate-x-1/2'
          }
        >
          <div className="flex items-center gap-3 rounded-2xl border border-cyan-400/35 bg-slate-950/90 px-4 py-3 shadow-2xl backdrop-blur-xl">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-lg">
              {caption.speaking ? <Volume2 className="h-5 w-5 animate-pulse" /> : <Mic className="h-5 w-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-cyan-300">
                <span>Ведущий шоу «ПитСтоп»</span>
                {caption.speaking && (
                  <span className="inline-flex items-end gap-0.5">
                    <span className="h-2 w-0.5 animate-bounce rounded-full bg-cyan-400" />
                    <span className="h-3 w-0.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:120ms]" />
                    <span className="h-1.5 w-0.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:240ms]" />
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold leading-snug text-white md:text-base">
                «{caption.text}»
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
