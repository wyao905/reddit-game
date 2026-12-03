import type { EnemyStats } from './enemy-model.js';

export const frontierLevelOneStats: EnemyStats = {
  maxHealth: 12,
  attack: 3,
  defense: 0,
  magic: 0,
  resistance: 0,
  speed: 11,
  criticalChance: 0.1,
  criticalDamage: 1.5,
};

// Entries grant stats when reaching levels 2, 3, 4, and 5.
export const frontierLevelGains: readonly Partial<EnemyStats>[] = [
  { maxHealth: 4, attack: 2 },
  { maxHealth: 4, attack: 2, defense: 1, resistance: 1 },
  { maxHealth: 4, attack: 2, defense: 1, resistance: 1 },
  { maxHealth: 4, attack: 2, defense: 1, resistance: 1 },
];
