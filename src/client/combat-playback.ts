import type { CombatActionView } from '../shared/api.js';

export function applyPlaybackAction(
  health: Record<string, number>,
  action: CombatActionView
): Record<string, number> {
  return {
    ...health,
    [action.targetId]: action.targetHealthAfter,
  };
}

export function playbackDuration(action: CombatActionView): number {
  return action.critical || action.blocked || action.effect === 'heal'
    ? 1_200
    : 800;
}
