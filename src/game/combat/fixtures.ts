import type { CombatantDefinition } from './types.js';
import { squadBaseStats } from './squad-base-stats.js';

export const prototypeSquad: CombatantDefinition[] = [
  {
    id: 'mara',
    name: 'Mara',
    side: 'squad',
    ...squadBaseStats,
    basicAttackType: 'physical',
  },
  {
    id: 'oren',
    name: 'Oren',
    side: 'squad',
    ...squadBaseStats,
    basicAttackType: 'physical',
  },
  {
    id: 'tavi',
    name: 'Tavi',
    side: 'squad',
    ...squadBaseStats,
    basicAttackType: 'magic',
  },
];
