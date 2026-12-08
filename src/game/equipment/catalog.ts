import type {
  EquipmentDefinition,
  EquipmentSlot,
  EquipmentStatBonuses,
  ItemRarity,
  WeaponClassification,
} from './types.js';

const FRONTIER = ['frontier'];
const PHYSICAL_MELEE: WeaponClassification[] = ['physical', 'melee'];
const MAGIC_PROJECTILE: WeaponClassification[] = ['magic', 'ranged', 'projectile'];
const MAGIC: WeaponClassification[] = ['magic'];
const DEFENSIVE: WeaponClassification[] = ['defensive'];

export const equipmentCatalog: EquipmentDefinition[] = [
  ...armorLine('helmet', 'head', [
    ['leather-helmet', 'Leather Helmet', 'common'],
    ['copper-helmet', 'Copper Helmet', 'uncommon'],
    ['steel-helmet', 'Steel Helmet', 'rare'],
  ], 'physical'),
  ...armorLine('tunic', 'chest', [
    ['leather-tunic', 'Leather Tunic', 'common'],
    ['copper-chestplate', 'Copper Chestplate', 'uncommon'],
    ['steel-chestplate', 'Steel Chestplate', 'rare'],
  ], 'physical'),
  ...armorLine('leggings', 'leggings', [
    ['leather-leggings', 'Leather Leggings', 'common'],
    ['copper-leggings', 'Copper Leggings', 'uncommon'],
    ['steel-leggings', 'Steel Leggings', 'rare'],
  ], 'physical'),
  ...armorLine('hood', 'head', [
    ['cloth-hood', 'Cloth Hood', 'common'],
    ['silk-hood', 'Silk Hood', 'uncommon'],
    ['runeweave-hood', 'Runeweave Hood', 'rare'],
  ], 'magic'),
  ...armorLine('robe', 'chest', [
    ['cloth-robe', 'Cloth Robe', 'common'],
    ['silk-robe', 'Silk Robe', 'uncommon'],
    ['runeweave-robe', 'Runeweave Robe', 'rare'],
  ], 'magic'),
  ...armorLine('pants', 'leggings', [
    ['cloth-pants', 'Cloth Pants', 'common'],
    ['silk-pants', 'Silk Pants', 'uncommon'],
    ['runeweave-pants', 'Runeweave Pants', 'rare'],
  ], 'magic'),
  weapon('wooden-short-sword', 'Wooden Short Sword', 'common', 1, { attack: 1 }, ['stab'], PHYSICAL_MELEE),
  weapon('copper-short-sword', 'Copper Short Sword', 'uncommon', 1, { attack: 2 }, ['stab'], PHYSICAL_MELEE),
  weapon('steel-short-sword', 'Steel Short Sword', 'rare', 1, { attack: 3 }, ['stab'], PHYSICAL_MELEE),
  weapon('mythril-short-sword', 'Mythril Short Sword', 'epic', 1, { attack: 4 }, ['stab'], PHYSICAL_MELEE),
  weapon('wooden-longsword', 'Wooden Longsword', 'common', 2, { attack: 2 }, ['slice'], PHYSICAL_MELEE),
  weapon('copper-longsword', 'Copper Longsword', 'uncommon', 2, { attack: 4 }, ['slice'], PHYSICAL_MELEE),
  weapon('steel-longsword', 'Steel Longsword', 'rare', 2, { attack: 6 }, ['slice'], PHYSICAL_MELEE),
  offhand('cask-lid-buckler', 'Cask-Lid Buckler', 'common', { defense: 1, blockChance: 0.05 }, ['taunt'], DEFENSIVE),
  offhand('copper-buckler', 'Copper Buckler', 'uncommon', { defense: 2, blockChance: 0.05 }, ['taunt'], DEFENSIVE),
  offhand('steel-buckler', 'Steel Buckler', 'rare', { defense: 3, blockChance: 0.05 }, ['taunt'], DEFENSIVE),
  offhand('mythril-buckler', 'Mythril Buckler', 'epic', { defense: 4, blockChance: 0.05 }, ['taunt'], DEFENSIVE),
  weapon('magical-stick', 'Magical Stick', 'common', 1, { magic: 1 }, ['spark'], MAGIC_PROJECTILE),
  weapon('copper-wand', 'Copper Wand', 'uncommon', 1, { magic: 2 }, ['spark'], MAGIC_PROJECTILE),
  weapon('steel-wand', 'Steel Wand', 'rare', 1, { magic: 3 }, ['spark'], MAGIC_PROJECTILE),
  weapon('gnarled-branch', 'Gnarled Branch', 'common', 1, { magic: 1 }, ['heal'], MAGIC),
  weapon('copper-sceptre', 'Copper Sceptre', 'uncommon', 1, { magic: 2 }, ['heal'], MAGIC),
  weapon('steel-sceptre', 'Steel Sceptre', 'rare', 1, { magic: 3 }, ['heal'], MAGIC),
  offhand('chicken-bones', 'Chicken Bones', 'common', { magic: 1 }, [], MAGIC),
  offhand('raven-claw-talisman', 'Raven Claw Talisman', 'uncommon', { magic: 2 }, [], MAGIC),
  offhand('wolf-claw-talisman', 'Wolf Claw Talisman', 'rare', { magic: 3 }, [], MAGIC),
  ...hollowrootLine([
    ['yew-bow', 'Yew Bow', 'common', 3, { attack: 2, speed: 1 }],
    ['copperbound-bow', 'Copperbound Bow', 'uncommon', 4, { attack: 3, speed: 1 }],
    ['steelbound-bow', 'Steelbound Bow', 'rare', 7, { attack: 4, speed: 2 }],
    ['mythril-bow', 'Mythril Bow', 'epic', 10, { attack: 5, speed: 2 }],
  ], 2, 'volley', ['physical', 'ranged', 'projectile']),
  ...hollowrootLine([
    ['stone-hammer', 'Stone Hammer', 'common', 3, { attack: 3 }],
    ['copper-hammer', 'Copper Hammer', 'uncommon', 4, { attack: 4 }],
    ['steel-hammer', 'Steel Hammer', 'rare', 7, { attack: 6 }],
    ['mythril-hammer', 'Mythril Hammer', 'epic', 10, { attack: 8 }],
  ], 2, 'smash', ['physical', 'melee']),
  ...hollowrootLine([
    ['reed-wand', 'Reed Wand', 'common', 3, { magic: 2, speed: 1 }],
    ['copper-rune-wand', 'Copper Rune Wand', 'uncommon', 4, { magic: 3, speed: 1 }],
    ['steel-rune-wand', 'Steel Rune Wand', 'rare', 7, { magic: 4, speed: 2 }],
    ['mythril-rune-wand', 'Mythril Rune Wand', 'epic', 10, { magic: 5, speed: 2 }],
  ], 1, 'arc-bolt', ['magic', 'ranged', 'projectile']),
  ...hollowrootLine([
    ['flint-throwing-knives', 'Flint Throwing Knives', 'common', 3, { attack: 1, speed: 2, criticalChance: 0.03 }],
    ['copper-throwing-knives', 'Copper Throwing Knives', 'uncommon', 4, { attack: 2, speed: 2, criticalChance: 0.04 }],
    ['steel-throwing-knives', 'Steel Throwing Knives', 'rare', 7, { attack: 3, speed: 3, criticalChance: 0.05 }],
    ['mythril-throwing-knives', 'Mythril Throwing Knives', 'epic', 10, { attack: 4, speed: 3, criticalChance: 0.06 }],
  ], 1, 'flurry', ['physical', 'ranged', 'projectile']),
];

type CatalogRarity = Exclude<ItemRarity, 'legendary'>;
type ArmorKind = 'physical' | 'magic';
type LineEntry = readonly [id: string, name: string, rarity: CatalogRarity];
type HollowrootEntry = readonly [id: string, name: string, rarity: CatalogRarity,
  level: number, bonuses: EquipmentStatBonuses];

function hollowrootLine(entries: readonly HollowrootEntry[], handUsage: 1 | 2,
  skillId: string, classifications: WeaponClassification[]): EquipmentDefinition[] {
  return entries.map(([id, name, rarity, itemLevel, bonuses]) => ({
    ...weapon(id, name, rarity, handUsage, bonuses, [skillId], classifications),
    description: 'A weapon made for the wooded heights of Hollowroot Pass.',
    itemLevel,
    baseSellPrice: Math.floor(({ common: 8, uncommon: 20, rare: 45, epic: 100 }[rarity]) *
      (1 + (itemLevel - 1) / 10)),
    themeTags: ['hollowroot'],
  }));
}

function armorLine(
  piece: 'helmet' | 'tunic' | 'leggings' | 'hood' | 'robe' | 'pants',
  slot: EquipmentSlot,
  entries: readonly LineEntry[],
  kind: ArmorKind
): EquipmentDefinition[] {
  return entries.map(([id, name, rarity]) => {
    const tier = tierFor(rarity);
    const isChest = slot === 'chest';
    const bonuses = kind === 'physical'
      ? { defense: isChest ? tier * 2 : tier, maxHealth: isChest ? tier * 4 : tier * 2 }
      : { resistance: isChest ? tier * 2 : tier, ...(isChest ? { magic: tier } : {}) };
    return definition(
      id,
      name,
      rarity,
      [slot],
      bonuses,
      [],
      `Frontier ${piece} made for an expedition squad.`
    );
  });
}

function weapon(
  id: string,
  name: string,
  rarity: CatalogRarity,
  handUsage: 1 | 2,
  bonuses: EquipmentStatBonuses,
  skillIds: string[],
  classifications: WeaponClassification[]
): EquipmentDefinition {
  return {
    ...definition(id, name, rarity, ['mainHand'], bonuses, skillIds, 'A dependable frontier weapon.'),
    handUsage,
    classifications: [...classifications],
  };
}

function offhand(
  id: string,
  name: string,
  rarity: CatalogRarity,
  bonuses: EquipmentStatBonuses,
  skillIds: string[],
  classifications: WeaponClassification[]
): EquipmentDefinition {
  return {
    ...definition(id, name, rarity, ['secondary'], bonuses, skillIds, 'A useful companion for the secondary hand.'),
    handUsage: 1,
    classifications: [...classifications],
  };
}

function definition(
  id: string,
  name: string,
  rarity: CatalogRarity,
  allowedSlots: EquipmentSlot[],
  bonuses: EquipmentStatBonuses,
  skillIds: string[],
  description: string
): EquipmentDefinition {
  return {
    id,
    name,
    description,
    rarity,
    itemLevel: levelFor(rarity),
    baseSellPrice: Math.floor(({ common: 8, uncommon: 20, rare: 45, epic: 100 }[rarity]) *
      (1 + (levelFor(rarity) - 1) / 10)),
    themeTags: [...FRONTIER],
    allowedSlots,
    bonuses,
    skillIds,
    classifications: [],
  };
}

function tierFor(rarity: CatalogRarity): number {
  return { common: 1, uncommon: 2, rare: 3, epic: 4 }[rarity];
}

function levelFor(rarity: CatalogRarity): number {
  return { common: 1, uncommon: 4, rare: 7, epic: 10 }[rarity];
}
