import type { CombatantDefinition } from './types.js';
import { squadBaseStats } from './squad-base-stats.js';
import { squadMemberIds, starterMemberNames } from '../squad/identity.js';

export const prototypeSquad: CombatantDefinition[] = [
  {
    id: squadMemberIds[0],
    name: starterMemberNames[squadMemberIds[0]],
    side: 'squad',
    ...squadBaseStats,
    basicAttackType: 'physical',
  },
  {
    id: squadMemberIds[1],
    name: starterMemberNames[squadMemberIds[1]],
    side: 'squad',
    ...squadBaseStats,
    basicAttackType: 'physical',
  },
  {
    id: squadMemberIds[2],
    name: starterMemberNames[squadMemberIds[2]],
    side: 'squad',
    ...squadBaseStats,
    basicAttackType: 'magic',
  },
];
