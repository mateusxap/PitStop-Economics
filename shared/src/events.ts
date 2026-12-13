import type { AvatarId, TimingPresetKey } from './constants.js';
import type {
  LeadRecord,
  LeadSubmissionInput,
  PlayerState,
  ShowSnapshot,
  VoiceCue,
} from './types.js';

export interface AckResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface ClientToServerEvents {
  'stage:subscribe': (
    payload: { code: string },
    cb: (res: AckResult<ShowSnapshot>) => void,
  ) => void;

  'player:join': (
    payload: {
      code: string;
      nickname: string;
      avatarId: AvatarId;
      sessionToken?: string;
    },
    cb: (res: AckResult<{ player: PlayerState; snapshot: ShowSnapshot }>) => void,
  ) => void;

  'player:reconnect': (
    payload: { code: string; sessionToken: string },
    cb: (res: AckResult<{ player: PlayerState; snapshot: ShowSnapshot }>) => void,
  ) => void;

  'player:answer': (
    payload: {
      code: string;
      sessionToken: string;
      questionId: string;
      optionId?: string;
      lineIndex?: number;
    },
    cb: (res: AckResult<{ accepted: boolean }>) => void,
  ) => void;

  'player:arm_booster': (
    payload: { code: string; sessionToken: string },
    cb: (res: AckResult<{ armed: boolean }>) => void,
  ) => void;

  'player:ask_expert': (
    payload: { code: string; sessionToken: string; text: string },
    cb: (res: AckResult<{ boosterGranted: boolean; autoReply: string }>) => void,
  ) => void;

  'player:place_bet': (
    payload: { code: string; sessionToken: string; targetPlayerId: string },
    cb: (res: AckResult<{ targetPlayerId: string }>) => void,
  ) => void;

  'player:submit_lead': (
    payload: { code: string; sessionToken: string; lead: LeadSubmissionInput },
    cb: (res: AckResult<{ lead: LeadRecord }>) => void,
  ) => void;

  // Optional operator/speaker controls (also usable from Stage quick bar)
  'director:start_now': (
    payload: { code: string },
    cb?: (res: AckResult) => void,
  ) => void;

  'director:toggle_autopilot': (
    payload: { code: string; autopilot: boolean },
    cb?: (res: AckResult) => void,
  ) => void;

  'director:toggle_subtitles': (
    payload: { code: string; showSubtitles: boolean },
    cb?: (res: AckResult) => void,
  ) => void;

  'director:toggle_pause': (
    payload: { code: string },
    cb?: (res: AckResult) => void,
  ) => void;

  'director:next_step': (
    payload: { code: string },
    cb?: (res: AckResult) => void,
  ) => void;

  'director:add_bots': (
    payload: { code: string; count: number },
    cb?: (res: AckResult<{ added: number }>) => void,
  ) => void;

  'director:set_preset': (
    payload: { code: string; preset: TimingPresetKey },
    cb?: (res: AckResult) => void,
  ) => void;

  'director:spotlight_question': (
    payload: { code: string; questionId: string | null },
    cb?: (res: AckResult) => void,
  ) => void;

  'director:reset_show': (
    payload: { code: string; keepBots?: boolean },
    cb?: (res: AckResult) => void,
  ) => void;
}

export interface ServerToClientEvents {
  'show:snapshot': (snapshot: ShowSnapshot) => void;
  'show:voice': (cue: VoiceCue) => void;
}
