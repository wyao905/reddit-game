import type { EquipmentRegistry } from '../equipment/registry.js';
import type {
  EquipmentDefinition,
  ItemRarity,
} from '../equipment/types.js';
import type { RandomSource } from '../random.js';

export interface EquipmentDropArea {
  minimumItemLevel: number;
  maximumItemLevel: number;
  themeTags: readonly string[];
}

export interface EquipmentDropRequest {
  expeditionSucceeded: boolean;
  area: EquipmentDropArea;
  bossVictory?: boolean;
}

type DropRarity = Exclude<ItemRarity, 'legendary'>;
type DropPools = Record<DropRarity, EquipmentDefinition[]>;

export function rollEquipmentDrops(
  request: EquipmentDropRequest,
  random: RandomSource,
  registry: EquipmentRegistry
): string[] {
  if (!request.expeditionSucceeded) return [];

  const pools = createDropPools(request.area, registry);
  const regularSucceeded = random.next() < 0.5;
  const rareSucceeded = random.next() < 0.1;
  const drops: string[] = [];

  if (regularSucceeded) {
    const rarity = rollRegularRarity(random.next());
    drops.push(selectDefinition(pools[rarity], random.next()).id);
  }
  if (rareSucceeded) {
    const rarity = random.next() < 0.85 ? 'rare' : 'epic';
    drops.push(selectDefinition(pools[rarity], random.next()).id);
  }
  if (request.bossVictory) {
    drops.push(selectDefinition(pools.rare, random.next()).id);
  }

  return drops;
}

function createDropPools(
  area: EquipmentDropArea,
  registry: EquipmentRegistry
): DropPools {
  if (
    !Number.isInteger(area.minimumItemLevel) ||
    !Number.isInteger(area.maximumItemLevel) ||
    area.minimumItemLevel < 1 ||
    area.maximumItemLevel < area.minimumItemLevel
  ) {
    throw new Error('Equipment drop area level range is invalid.');
  }
  if (area.themeTags.length === 0) {
    throw new Error('Equipment drop area requires at least one theme tag.');
  }

  return Object.fromEntries(
    (['common', 'uncommon', 'rare', 'epic'] as const).map((rarity) => {
      const pool = registry.getDropPool({
        rarity,
        minItemLevel: area.minimumItemLevel,
        maxItemLevel: area.maximumItemLevel,
        themeTags: area.themeTags,
      });
      if (pool.length === 0) {
        throw new Error(
          `No ${rarity} equipment is eligible for this area's level and themes.`
        );
      }
      return [rarity, pool];
    })
  ) as DropPools;
}

function rollRegularRarity(value: number): DropRarity {
  if (value < 0.5) return 'common';
  if (value < 0.85) return 'uncommon';
  if (value < 0.95) return 'rare';
  return 'epic';
}

function selectDefinition(
  pool: readonly EquipmentDefinition[],
  value: number
): EquipmentDefinition {
  const definition = pool[Math.floor(value * pool.length)];
  if (!definition) throw new Error('Random source returned an invalid value.');
  return definition;
}
