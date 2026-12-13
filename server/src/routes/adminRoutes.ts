import crypto from 'node:crypto';
import { Router } from 'express';
import type { EventConfig } from '@pitstop/shared';
import { PitStopDatabase } from '../db/database.js';
import { createDefaultDemoEvent } from '../db/seed.js';
import { RoomManager } from '../engine/RoomManager.js';
import { buildLeadsCsv } from '../services/AnalyticsService.js';
import {
  buildJoinUrl,
  detectLanIp,
  generateQrDataUrl,
  getRuntimePublicUrl,
  setRuntimePublicUrl,
} from '../services/NetworkService.js';

export function createAdminRouter(db: PitStopDatabase, rooms: RoomManager): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      lanIp: detectLanIp(),
      publicUrl: getRuntimePublicUrl() || null,
      timestamp: new Date().toISOString(),
    });
  });

  router.post('/public-url', (req, res) => {
    const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    setRuntimePublicUrl(url);
    res.json({ ok: true, publicUrl: getRuntimePublicUrl() || null });
  });

  router.get('/events', (_req, res) => {
    res.json({ events: db.listEvents() });
  });

  router.get('/events/:code', (req, res) => {
    const director = rooms.getOrCreateRoomByCode(req.params.code);
    if (!director) {
      res.status(404).json({ error: 'Мероприятие не найдено' });
      return;
    }
    res.json({ event: director.getConfig(), snapshot: director.getSnapshot() });
  });

  router.post('/events', (req, res) => {
    const body = req.body as Partial<EventConfig>;
    const base = createDefaultDemoEvent();
    const rawCode = (body.code ?? `RACE${Math.floor(100 + Math.random() * 899)}`)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');

    if (db.getEventByCode(rawCode)) {
      res.status(409).json({ error: `Код комнаты «${rawCode}» уже занят` });
      return;
    }

    const created: EventConfig = {
      ...base,
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      code: rawCode,
      branding: { ...base.branding, ...(body.branding ?? {}) },
      autopilot: body.autopilot ?? true,
      autoFillBots: body.autoFillBots ?? true,
      showSubtitles: body.showSubtitles ?? true,
      minGridSize: body.minGridSize ?? 12,
      timingPreset: body.timingPreset ?? 'pitch',
      questions: Array.isArray(body.questions) && body.questions.length > 0 ? body.questions : base.questions,
      createdAt: new Date().toISOString(),
    };

    const director = rooms.syncUpdatedEvent(created);
    res.status(201).json({ event: director.getConfig() });
  });

  router.put('/events/:code', (req, res) => {
    const director = rooms.getOrCreateRoomByCode(req.params.code);
    if (!director) {
      res.status(404).json({ error: 'Мероприятие не найдено' });
      return;
    }
    const prev = director.getConfig();
    const patch = req.body as Partial<EventConfig>;
    const updated: EventConfig = {
      ...prev,
      branding: { ...prev.branding, ...(patch.branding ?? {}) },
      autopilot: patch.autopilot ?? prev.autopilot,
      autoFillBots: patch.autoFillBots ?? prev.autoFillBots,
      showSubtitles: patch.showSubtitles ?? prev.showSubtitles ?? true,
      minGridSize: patch.minGridSize ?? prev.minGridSize,
      timingPreset: patch.timingPreset ?? prev.timingPreset,
      questions: Array.isArray(patch.questions) && patch.questions.length > 0 ? patch.questions : prev.questions,
    };

    director.updateConfig(updated);
    res.json({ event: director.getConfig() });
  });

  router.get('/events/:code/qr', async (req, res) => {
    const director = rooms.getOrCreateRoomByCode(req.params.code);
    if (!director) {
      res.status(404).json({ error: 'Мероприятие не найдено' });
      return;
    }
    const origin = req.headers.origin ?? `${req.protocol}://${req.get('host')}`;
    director.setOriginHint(origin);
    const joinUrl = buildJoinUrl(director.code, origin);
    const qrDataUrl = await generateQrDataUrl(joinUrl);
    res.json({ joinUrl, qrDataUrl, lanIp: detectLanIp() });
  });

  router.get('/events/:code/analytics', (req, res) => {
    const director = rooms.getOrCreateRoomByCode(req.params.code);
    if (!director) {
      res.status(404).json({ error: 'Мероприятие не найдено' });
      return;
    }
    res.json({ analytics: director.getAnalytics() });
  });

  router.get('/events/:code/leads.csv', (req, res) => {
    const director = rooms.getOrCreateRoomByCode(req.params.code);
    if (!director) {
      res.status(404).json({ error: 'Мероприятие не найдено' });
      return;
    }
    const analytics = director.getAnalytics();
    const csv = buildLeadsCsv(analytics.leads);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pitstop-leads-${director.code.toLowerCase()}.csv"`,
    );
    res.send(csv);
  });

  router.post('/events/:code/reset', (req, res) => {
    const director = rooms.getOrCreateRoomByCode(req.params.code);
    if (!director) {
      res.status(404).json({ error: 'Мероприятие не найдено' });
      return;
    }
    const clearLeads = Boolean(req.body?.clearLeads);
    if (clearLeads) {
      db.clearLeads(director.eventId);
    }
    director.resetShow(false);
    res.json({ ok: true, snapshot: director.getSnapshot() });
  });

  return router;
}
