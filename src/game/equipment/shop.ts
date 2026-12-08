import { equipmentCatalog } from './catalog.js';
import type { EquipmentDefinition } from './types.js';
import type { FactionProgress } from '../world/access.js';
import { initiativeCompleted } from '../world/access.js';

export const shopLines = {
  armourer: ['leather-helmet', 'leather-tunic', 'leather-leggings', 'cask-lid-buckler'],
  tailor: ['cloth-hood', 'cloth-robe', 'cloth-pants'],
  weaponsmith: ['wooden-short-sword', 'wooden-longsword'],
  spellforge: ['magical-stick', 'gnarled-branch', 'chicken-bones'],
} as const;

const upgrades: Record<string, string> = {
  'leather-helmet': 'copper-helmet', 'leather-tunic': 'copper-chestplate',
  'leather-leggings': 'copper-leggings', 'cask-lid-buckler': 'copper-buckler',
  'cloth-hood': 'silk-hood', 'cloth-robe': 'silk-robe', 'cloth-pants': 'silk-pants',
  'wooden-short-sword': 'copper-short-sword', 'wooden-longsword': 'copper-longsword',
  'magical-stick': 'copper-wand', 'gnarled-branch': 'copper-sceptre',
  'chicken-bones': 'raven-claw-talisman',
};

// The basic shop line is deliberately weaker than expedition gear at its level.
export const vendorEquipmentCatalog: EquipmentDefinition[] = Object.values(shopLines)
  .flatMap((line) => line.flatMap((baseId) => [baseId, upgrades[baseId]!]))
  .map((sourceId) => {
    const source = equipmentCatalog.find((item) => item.id === sourceId)!;
    return { ...source, id: `vendor-${sourceId}`, name: `Vanguard ${source.name}`,
      description: 'Basic equipment issued by the Vanguard.', rarity: 'common',
      themeTags: ['vendor'], bonuses: Object.fromEntries(Object.entries(source.bonuses)
        .map(([stat, amount]) => [stat, stat === 'blockChance' ? amount : Math.max(0, Math.floor(amount / 2))])) };
  });

export function vendorPrice(definition: EquipmentDefinition): number {
  return definition.itemLevel === 1 ? 25 : 80;
}

export function purchasePrice(definition: EquipmentDefinition, marketplace: boolean): number {
  return Math.max(1, Math.round(vendorPrice(definition) * (marketplace ? 0.95 : 1)));
}

export function salePrice(definition: EquipmentDefinition, upgradeLevel = 0, marketplace = false): number {
  const value = definition.baseSellPrice * (1 + 0.5 * upgradeLevel);
  return Math.max(1, Math.round(value * (marketplace ? 1.05 : 1)));
}

export function shopForItem(definitionId: string): string | undefined {
  const sourceId = definitionId.replace(/^vendor-/, '');
  return Object.entries(shopLines).find(([, line]) =>
    line.some((baseId) => baseId === sourceId || upgrades[baseId] === sourceId))?.[0];
}

export function shopStock(progress: FactionProgress): EquipmentDefinition[] {
  return vendorEquipmentCatalog.filter((item) =>
    initiativeCompleted(progress, `${shopForItem(item.id)}-1`));
}
