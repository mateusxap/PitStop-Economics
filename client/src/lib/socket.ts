import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@pitstop/shared';

export type PitStopSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let sharedSocket: PitStopSocket | null = null;

export function getSocket(): PitStopSocket {
  if (!sharedSocket) {
    sharedSocket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
    });
  }
  return sharedSocket;
}

export function createIsolatedSocket(): PitStopSocket {
  return io(window.location.origin, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    forceNew: true,
  });
}
