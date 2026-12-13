import type { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@pitstop/shared';
import { RoomManager } from '../engine/RoomManager.js';

export function registerSocketHandlers(
  io: Server<ClientToServerEvents, ServerToClientEvents>,
  rooms: RoomManager,
): void {
  io.on('connection', (socket) => {
    const originHeader = socket.handshake.headers.origin;

    socket.on('stage:subscribe', ({ code }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: `Комната «${code}» не найдена` });
        return;
      }
      director.setOriginHint(originHeader);
      socket.join(director.code);
      cb({ ok: true, data: director.getSnapshot() });
    });

    socket.on('player:join', ({ code, nickname, avatarId, sessionToken }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: `Комната «${code}» не найдена` });
        return;
      }
      director.setOriginHint(originHeader);
      socket.join(director.code);
      const data = director.joinPlayer(nickname, avatarId, sessionToken);
      cb({ ok: true, data });
    });

    socket.on('player:reconnect', ({ code, sessionToken }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: `Комната «${code}» не найдена` });
        return;
      }
      socket.join(director.code);
      const data = director.reconnectPlayer(sessionToken);
      if (!data) {
        cb({ ok: false, error: 'Сессия не найдена — войдите заново' });
        return;
      }
      cb({ ok: true, data });
    });

    socket.on('player:answer', ({ code, sessionToken, questionId, optionId, lineIndex }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: 'Комната не найдена' });
        return;
      }
      const res = director.submitAnswer(sessionToken, questionId, optionId, lineIndex);
      cb({ ok: res.ok, error: res.error, data: { accepted: res.ok } });
    });

    socket.on('player:arm_booster', ({ code, sessionToken }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: 'Комната не найдена' });
        return;
      }
      const res = director.armBooster(sessionToken);
      cb({ ok: res.ok, error: res.error, data: { armed: res.armed } });
    });

    socket.on('player:ask_expert', ({ code, sessionToken, text }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: 'Комната не найдена' });
        return;
      }
      const res = director.askExpert(sessionToken, text);
      cb({
        ok: res.ok,
        error: res.error,
        data: { boosterGranted: res.boosterGranted, autoReply: res.autoReply },
      });
    });

    socket.on('player:place_bet', ({ code, sessionToken, targetPlayerId }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: 'Комната не найдена' });
        return;
      }
      const res = director.placeBet(sessionToken, targetPlayerId);
      cb({ ok: res.ok, error: res.error, data: { targetPlayerId } });
    });

    socket.on('player:submit_lead', ({ code, sessionToken, lead }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) {
        cb({ ok: false, error: 'Комната не найдена' });
        return;
      }
      const res = director.submitLead(sessionToken, lead);
      cb({ ok: res.ok, error: res.error, data: res.lead ? { lead: res.lead } : undefined });
    });

    socket.on('director:start_now', ({ code }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.startNow();
      cb?.({ ok: true });
    });

    socket.on('director:toggle_autopilot', ({ code, autopilot }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.toggleAutopilot(autopilot);
      cb?.({ ok: true });
    });

    socket.on('director:toggle_subtitles', ({ code, showSubtitles }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.toggleSubtitles(Boolean(showSubtitles));
      cb?.({ ok: true });
    });

    socket.on('director:toggle_pause', ({ code }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.togglePause();
      cb?.({ ok: true });
    });

    socket.on('director:next_step', ({ code }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.nextStep();
      cb?.({ ok: true });
    });

    socket.on('director:add_bots', ({ code, count }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      const added = director.addBots(count);
      cb?.({ ok: true, data: { added } });
    });

    socket.on('director:set_preset', ({ code, preset }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.setTimingPreset(preset);
      cb?.({ ok: true });
    });

    socket.on('director:spotlight_question', ({ code, questionId }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.spotlightQuestion(questionId);
      cb?.({ ok: true });
    });

    socket.on('director:reset_show', ({ code, keepBots }, cb) => {
      const director = rooms.getOrCreateRoomByCode(code);
      if (!director) return cb?.({ ok: false, error: 'Комната не найдена' });
      director.resetShow(Boolean(keepBots));
      cb?.({ ok: true });
    });
  });
}
