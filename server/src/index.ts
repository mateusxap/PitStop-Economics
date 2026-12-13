import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@pitstop/shared';
import { CONFIG } from './config.js';
import { PitStopDatabase } from './db/database.js';
import { RoomManager } from './engine/RoomManager.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { detectLanIp } from './services/NetworkService.js';
import { registerSocketHandlers } from './socket/registerSocketHandlers.js';

export function createAppServer(dbPath: string = CONFIG.dbPath) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: '*' },
  });

  const db = new PitStopDatabase(dbPath);
  const rooms = new RoomManager(db, io);

  // Pre-warm default demo room
  rooms.getOrCreateRoomByCode(CONFIG.defaultEventCode);

  app.use('/api', createAdminRouter(db, rooms));
  registerSocketHandlers(io, rooms);

  // Serve built React frontend in production / unified single-port mode
  if (fs.existsSync(CONFIG.clientDistPath)) {
    app.use(express.static(CONFIG.clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(CONFIG.clientDistPath, 'index.html'));
    });
  }

  const close = () =>
    new Promise<void>((resolve) => {
      rooms.disposeAll();
      io.close(() => {
        httpServer.close(() => {
          db.close();
          resolve();
        });
      });
    });

  return { app, httpServer, io, db, rooms, close };
}

// Start server when run directly
const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith('index.ts')
  || process.argv[1] && path.resolve(process.argv[1]).endsWith('index.js');

if (isMain) {
  const { httpServer } = createAppServer();
  httpServer.listen(CONFIG.port, '0.0.0.0', () => {
    const lanIp = detectLanIp();
    const baseLocal = `http://localhost:${CONFIG.port}`;
    const baseLan = CONFIG.publicUrl || `http://${lanIp}:${CONFIG.port}`;
    console.log('');
    console.log('===============================================================');
    console.log('  🏎️  ПИТСТОП MVP — АВТОНОМНАЯ ШОУ-ПЛАТФОРМА ЗАПУЩЕНА!');
    console.log('===============================================================');
    console.log(`  Главная панель:    ${baseLocal}/`);
    console.log(`  Экран-сцена (16:9): ${baseLocal}/stage/${CONFIG.defaultEventCode}`);
    console.log(`  Демо на 1 экране:  ${baseLocal}/demo`);
    console.log(`  Админка и лиды:    ${baseLocal}/admin`);
    console.log(`  Вход с телефонов:  ${baseLan}/play/${CONFIG.defaultEventCode}`);
    console.log('===============================================================');
    console.log('');
  });
}
