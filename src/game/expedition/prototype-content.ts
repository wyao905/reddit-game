import type { AreaLevelRange, ExpeditionPlanConfig } from './types.js';

export const prototypeAreaLevels: AreaLevelRange = {
  minimum: 4,
  maximum: 5,
};

export const prototypePlanConfig: ExpeditionPlanConfig = {
  normalCombatCount: 4,
  normalEventPools: ['frontier', 'frontier'],
  rareEventChance: 0.2,
  rareEventPool: 'rare',
};

export const prototypeExpeditionRewards = {
  successCrowns: 100,
  failureCrowns: 20,
  bossBonusCrowns: 50,
} as const;

export const prototypeEquipmentDropArea = {
  minimumItemLevel: 1,
  maximumItemLevel: 10,
  themeTags: ['frontier'],
} as const;
