import type { AreaLevelRange, ExpeditionPlanConfig } from './types.js';

export const prototypeAreaLevels: AreaLevelRange = {
  minimum: 4,
  maximum: 5,
};

export const prototypePlanConfig: ExpeditionPlanConfig = {
  normalCombatCount: 4,
  normalEventPools: ['frontier', 'frontier'],
  rareEventChance: 0,
  rareEventPool: 'rare',
};

export const prototypeExpeditionRewards = {
  successCrowns: 120,
  failureCrowns: 0,
  bossBonusCrowns: 60,
} as const;

export const prototypeEquipmentDropArea = {
  minimumItemLevel: 1,
  maximumItemLevel: 10,
  themeTags: ['frontier'],
} as const;
