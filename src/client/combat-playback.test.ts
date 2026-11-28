import { describe, expect, it } from 'vitest';
import type { CombatActionView } from '../shared/api.js';
import { applyPlaybackAction, playbackDuration } from './combat-playback.js';

const normalAction: CombatActionView = {
  actorId: 'wolf-1',
  targetId: 'mara',
  message: 'Grey Wolf attacks Mara.',
  critical: false,
  blocked: false,
  effect: 'damage',
  amount: 5,
  targetHealthAfter: 51,
};

describe('combat playback', () => {
  it('updates only the resolved target health', () => {
    expect(applyPlaybackAction({ mara: 56, oren: 38 }, normalAction)).toEqual({
      mara: 51,
      oren: 38,
    });
  });

  it('uses longer timing for criticals, blocks, and healing', () => {
    expect(playbackDuration(normalAction)).toBe(800);
    expect(playbackDuration({ ...normalAction, critical: true })).toBe(1_200);
    expect(playbackDuration({ ...normalAction, blocked: true })).toBe(1_200);
    expect(playbackDuration({ ...normalAction, effect: 'heal' })).toBe(1_200);
  });
});
