import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');

export const CONFIG = {
  port: Number(process.env.PORT ?? 3000),
  publicUrl: (process.env.PUBLIC_URL ?? '').replace(/\/+$/, ''),
  dbPath: process.env.DB_PATH ?? path.join(serverRoot, 'data', 'pitstop.sqlite'),
  clientDistPath: path.resolve(serverRoot, '..', 'client', 'dist'),
  defaultEventCode: 'PITSTOP',
} as const;
