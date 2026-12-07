import type { AreaLevelRange, ExpeditionPlanConfig } from '../expedition/types.js';
import type { EquipmentDropArea } from '../rewards/equipment-drop.js';

export const factionIds = ['argent-vanguard', 'ironborne', 'aether-corps'] as const;
export type FactionId = (typeof factionIds)[number];

interface AreaBase {
  id: string;
  factionId: FactionId;
  name: string;
  description: string;
  levelRange: AreaLevelRange;
}

export interface PlayableArea extends AreaBase {
  unlockProjectId?: string;
  unlockProjectName?: string;
  requiredBossClearId?: string;
  planConfig: ExpeditionPlanConfig;
  equipmentDrops: EquipmentDropArea;
  combatPool: string;
  boss?: { requiredVictories: number; combatPool: string; discoveryEventPool: string };
}

export interface LockedArea extends AreaBase {
  unlockProjectId: string;
  unlockProjectName: string;
  requiredBossClearId: string;
}

export type AreaDefinition = PlayableArea | LockedArea;

export const factions: Record<FactionId, { name: string; description: string }> = {
  'argent-vanguard': {
    name: 'Argent Vanguard',
    description: 'The commonwealth union sends its soldiers beyond the green hills in pursuit of order and justice.',
  },
  ironborne: {
    name: 'Ironborne',
    description: 'The empire sends a powerful expedition from the badlands to claim the unknown.',
  },
  'aether-corps': {
    name: 'Aether Corps',
    description: 'An order of scholars and mages explores from the snowy mountains with magic and technology.',
  },
};

const frontierLevels = { minimum: 1, maximum: 5 };
const secondAreaLevels = { minimum: 3, maximum: 6 };
const frontierPlan: ExpeditionPlanConfig = {
  normalCombatCount: 4,
  normalEventPools: ['frontier', 'frontier'],
  rareEventChance: 0,
  rareEventPool: 'rare',
};
const hollowrootPlan: ExpeditionPlanConfig = {
  ...frontierPlan, normalEventPools: ['hollowroot-pass', 'hollowroot-pass'],
};
const frontierDrops = {
  minimumItemLevel: 1,
  maximumItemLevel: 10,
  themeTags: ['frontier'],
};
const hollowrootDrops = {
  minimumItemLevel: 3,
  maximumItemLevel: 10,
  themeTags: ['hollowroot'],
};

export const areas: readonly AreaDefinition[] = [
  {
    id: 'argent-frontier', factionId: 'argent-vanguard', name: 'Frontier',
    description: 'Green hills and forest edges beneath a small mountain range.',
    levelRange: frontierLevels, planConfig: frontierPlan,
    equipmentDrops: frontierDrops, combatPool: 'argent-frontier',
    boss: { requiredVictories: 9, combatPool: 'argent-frontier-boss',
      discoveryEventPool: 'argent-frontier-boss-discovery' },
  },
  {
    id: 'hollowroot-pass', factionId: 'argent-vanguard', name: 'Hollowroot Pass',
    description: 'A wooded mountain trail reached by a stone bridge over the gorge.',
    levelRange: secondAreaLevels,
    unlockProjectId: 'stone-bridge', unlockProjectName: 'Rebuild the Hollowroot Bridge',
    requiredBossClearId: 'argent-frontier',
    planConfig: hollowrootPlan, equipmentDrops: hollowrootDrops, combatPool: 'hollowroot-pass',
    boss: { requiredVictories: 14, combatPool: 'hollowroot-pass-boss',
      discoveryEventPool: 'hollowroot-pass-boss-discovery' },
  },
  {
    id: 'ironborne-frontier', factionId: 'ironborne', name: 'Frontier',
    description: 'Dry flats, canyon edges, and scattered oases.',
    levelRange: frontierLevels, planConfig: frontierPlan,
    equipmentDrops: frontierDrops, combatPool: 'ironborne-frontier',
  },
  {
    id: 'split-ravine', factionId: 'ironborne', name: 'The Split Ravine',
    description: 'A deep crevice crossed by a new route down and up its sides.',
    levelRange: secondAreaLevels,
    unlockProjectId: 'ravine-pathway', unlockProjectName: 'Forge a Ravine Pathway',
    requiredBossClearId: 'ironborne-frontier',
  },
  {
    id: 'aether-frontier', factionId: 'aether-corps', name: 'Frontier',
    description: 'Snowy slopes, mountain pines, and windswept ridges.',
    levelRange: frontierLevels, planConfig: frontierPlan,
    equipmentDrops: frontierDrops, combatPool: 'aether-frontier',
  },
  {
    id: 'glacierfall-basin', factionId: 'aether-corps', name: 'Glacierfall Basin',
    description: 'A former glacier lake feeding rivers down the mountains.',
    levelRange: secondAreaLevels,
    unlockProjectId: 'ice-block', unlockProjectName: 'Break the Glacierfall Iceblock',
    requiredBossClearId: 'aether-frontier',
  },
];

export function getArea(id: string): AreaDefinition {
  const area = areas.find((candidate) => candidate.id === id);
  if (!area) throw new Error('Unknown expedition area.');
  return area;
}

export function isFactionId(value: unknown): value is FactionId {
  return typeof value === 'string' && factionIds.includes(value as FactionId);
}
