import type { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  EventConfig,
  ServerToClientEvents,
} from '@pitstop/shared';
import { PitStopDatabase } from '../db/database.js';
import { ShowDirector } from './ShowDirector.js';

export class RoomManager {
  private readonly rooms = new Map<string, ShowDirector>();

  constructor(
    private readonly db: PitStopDatabase,
    private readonly io: Server<ClientToServerEvents, ServerToClientEvents>,
  ) {}

  getOrCreateRoomByCode(code: string): ShowDirector | null {
    const norm = code.trim().toUpperCase();
    const existing = this.rooms.get(norm);
    if (existing) return existing;

    const event = this.db.getEventByCode(norm);
    if (!event) return null;

    const director = new ShowDirector(event, this.db, {
      onSnapshot: (snapshot) => {
        this.io.to(norm).emit('show:snapshot', snapshot);
      },
      onVoice: (cue) => {
        this.io.to(norm).emit('show:voice', cue);
      },
    });
    this.rooms.set(norm, director);
    return director;
  }

  getOrCreateRoomById(id: string): ShowDirector | null {
    const event = this.db.getEventById(id);
    if (!event) return null;
    return this.getOrCreateRoomByCode(event.code);
  }

  syncUpdatedEvent(event: EventConfig): ShowDirector {
    const norm = event.code.trim().toUpperCase();
    const existing = this.rooms.get(norm);
    if (existing) {
      existing.updateConfig(event);
      return existing;
    }
    this.db.saveEvent(event);
    return this.getOrCreateRoomByCode(norm)!;
  }

  disposeAll(): void {
    for (const dir of this.rooms.values()) {
      dir.dispose();
    }
    this.rooms.clear();
  }
}
