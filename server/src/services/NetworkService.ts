import os from 'node:os';
import QRCode from 'qrcode';
import { CONFIG } from '../config.js';

let runtimePublicUrl = CONFIG.publicUrl;

export function setRuntimePublicUrl(url: string): void {
  runtimePublicUrl = url.trim().replace(/\/+$/, '');
}

export function getRuntimePublicUrl(): string {
  return runtimePublicUrl;
}

export function detectLanIp(): string {
  const nets = os.networkInterfaces();
  const candidates: string[] = [];

  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    const lower = name.toLowerCase();
    // Skip virtual/VPN adapters when better physical Wi-Fi/Ethernet exists
    const isVirtual =
      lower.includes('vethernet') ||
      lower.includes('virtual') ||
      lower.includes('vmware') ||
      lower.includes('vbox') ||
      lower.includes('docker') ||
      lower.includes('wsl') ||
      lower.includes('loopback');

    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        if (!isVirtual) {
          return addr.address;
        }
        candidates.push(addr.address);
      }
    }
  }

  return candidates[0] ?? '127.0.0.1';
}

export function buildJoinUrl(code: string, customOrigin?: string): string {
  const base =
    runtimePublicUrl ||
    (customOrigin && !customOrigin.includes('localhost') && !customOrigin.includes('127.0.0.1')
      ? customOrigin.replace(/\/+$/, '')
      : `http://${detectLanIp()}:${CONFIG.port}`);
  return `${base}/play/${encodeURIComponent(code.toUpperCase())}`;
}

export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    width: 360,
    margin: 2,
    color: {
      dark: '#070B14',
      light: '#FFFFFF',
    },
  });
}
