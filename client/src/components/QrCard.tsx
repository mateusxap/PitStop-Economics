import React, { useEffect, useState } from 'react';
import { QrCode, Smartphone, Wifi } from 'lucide-react';
import { api } from '../lib/api';

interface QrCardProps {
  code: string;
  compact?: boolean;
}

export const QrCard: React.FC<QrCardProps> = ({ code, compact = false }) => {
  const [qr, setQr] = useState<{ joinUrl: string; qrDataUrl: string; lanIp: string } | null>(null);

  useEffect(() => {
    let active = true;
    api.getQr(code).then((d) => {
      if (active) setQr(d);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <div className={`glass-panel flex flex-col items-center rounded-2xl text-center ${compact ? 'p-3' : 'p-5'}`}>
      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-cyan-300">
        <Smartphone className="h-3.5 w-3.5" /> Вход со смартфона
      </div>
      <div className="overflow-hidden rounded-xl bg-white p-2.5 shadow-xl">
        {qr ? (
          <img
            src={qr.qrDataUrl}
            alt="QR-код для входа в игру"
            className={compact ? 'h-32 w-32' : 'h-48 w-48'}
          />
        ) : (
          <div className={`flex items-center justify-center text-slate-400 ${compact ? 'h-32 w-32' : 'h-48 w-48'}`}>
            <QrCode className="h-12 w-12 animate-pulse" />
          </div>
        )}
      </div>
      <div className="mt-3">
        <div className="text-[11px] uppercase tracking-wider text-slate-400">Код комнаты</div>
        <div className="font-mono text-2xl font-black tracking-[0.2em] text-white">{code}</div>
      </div>
      {qr && !compact && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] text-slate-300">
          <Wifi className="h-3 w-3 shrink-0 text-emerald-400" />
          <span className="max-w-[240px] truncate">{qr.joinUrl}</span>
        </div>
      )}
    </div>
  );
};
