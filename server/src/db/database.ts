import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { EventConfig, LeadRecord } from '@pitstop/shared';
import { CONFIG } from '../config.js';
import { createDefaultDemoEvent } from './seed.js';

export class PitStopDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string = CONFIG.dbPath) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
    this.ensureSeed();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        config_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        player_id TEXT NOT NULL,
        record_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_leads_event_id ON leads(event_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_event_player ON leads(event_id, player_id);
    `);
  }

  private ensureSeed(): void {
    const existing = this.getEventByCode(CONFIG.defaultEventCode);
    if (!existing) {
      this.saveEvent(createDefaultDemoEvent());
    }
  }

  private normalizeEvent(raw: EventConfig): EventConfig {
    return {
      ...raw,
      code: raw.code.trim().toUpperCase(),
      showSubtitles: raw.showSubtitles ?? true,
    };
  }

  listEvents(): EventConfig[] {
    const rows = this.db
      .prepare('SELECT config_json FROM events ORDER BY created_at ASC')
      .all() as Array<{ config_json: string }>;
    return rows.map((r) => this.normalizeEvent(JSON.parse(r.config_json) as EventConfig));
  }

  getEventById(id: string): EventConfig | null {
    const row = this.db
      .prepare('SELECT config_json FROM events WHERE id = ?')
      .get(id) as { config_json: string } | undefined;
    return row ? this.normalizeEvent(JSON.parse(row.config_json) as EventConfig) : null;
  }

  getEventByCode(code: string): EventConfig | null {
    const normalized = code.trim().toUpperCase();
    const row = this.db
      .prepare('SELECT config_json FROM events WHERE UPPER(code) = ?')
      .get(normalized) as { config_json: string } | undefined;
    return row ? this.normalizeEvent(JSON.parse(row.config_json) as EventConfig) : null;
  }

  saveEvent(event: EventConfig): void {
    const normalized = this.normalizeEvent(event);
    this.db
      .prepare(`
        INSERT INTO events (id, code, config_json, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          code = excluded.code,
          config_json = excluded.config_json
      `)
      .run(normalized.id, normalized.code, JSON.stringify(normalized), normalized.createdAt);
  }

  upsertLead(lead: LeadRecord): void {
    this.db
      .prepare(`
        INSERT INTO leads (id, event_id, player_id, record_json, created_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(event_id, player_id) DO UPDATE SET
          record_json = excluded.record_json,
          created_at = excluded.created_at
      `)
      .run(lead.id, lead.eventId, lead.playerId, JSON.stringify(lead), lead.createdAt);
  }

  listLeads(eventId: string): LeadRecord[] {
    const rows = this.db
      .prepare('SELECT record_json FROM leads WHERE event_id = ? ORDER BY created_at DESC')
      .all(eventId) as Array<{ record_json: string }>;
    return rows.map((r) => JSON.parse(r.record_json) as LeadRecord);
  }

  clearLeads(eventId: string): void {
    this.db.prepare('DELETE FROM leads WHERE event_id = ?').run(eventId);
  }

  close(): void {
    this.db.close();
  }
}
