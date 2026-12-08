import { describe, expect, it } from 'vitest';
import { equipmentCatalog } from './catalog.js';
import { prototypeEquipmentRegistry } from './registry.js';

describe('equipment catalog', () => {
  it('contains unique Frontier and Hollowroot definitions', () => {
    expect(equipmentCatalog).toHaveLength(54);
    expect(new Set(equipmentCatalog.map((item) => item.id)).size).toBe(54);
    expect(equipmentCatalog.filter((item) => item.themeTags.includes('frontier'))).toHaveLength(38);
    expect(equipmentCatalog.filter((item) => item.themeTags.includes('hollowroot'))).toHaveLength(16);
  });

  it('uses the approved rarity levels and representative stat templates', () => {
    expect(prototypeEquipmentRegistry.get('leather-tunic')).toMatchObject({
      rarity: 'common',
      itemLevel: 1,
      bonuses: { defense: 2, maxHealth: 4 },
    });
    expect(prototypeEquipmentRegistry.get('runeweave-robe')).toMatchObject({
      rarity: 'rare',
      itemLevel: 7,
      bonuses: { resistance: 6, magic: 3 },
    });
    expect(prototypeEquipmentRegistry.get('mythril-short-sword')).toMatchObject({
      rarity: 'epic',
      itemLevel: 10,
      bonuses: { attack: 4 },
      skillIds: ['stab'],
    });
  });

  it('classifies weapon lines so matching buffs can follow either equipped skill', () => {
    const expected = {
      'wooden-short-sword': ['physical', 'melee'],
      'cask-lid-buckler': ['defensive'],
      'gnarled-branch': ['magic'],
      'yew-bow': ['physical', 'ranged', 'projectile'],
      'stone-hammer': ['physical', 'melee'],
      'reed-wand': ['magic', 'ranged', 'projectile'],
      'flint-throwing-knives': ['physical', 'ranged', 'projectile'],
    } as const;
    for (const [id, classifications] of Object.entries(expected)) {
      expect(prototypeEquipmentRegistry.get(id).classifications).toEqual(classifications);
    }
    expect(prototypeEquipmentRegistry.get('leather-tunic').classifications).toEqual([]);
    expect(prototypeEquipmentRegistry.get('vendor-wooden-short-sword').classifications)
      .toEqual(['physical', 'melee']);
  });

  it('filters drop pools by rarity, inclusive level range, and theme overlap', () => {
    const epicFrontier = prototypeEquipmentRegistry.getDropPool({
      rarity: 'epic',
      minItemLevel: 1,
      maxItemLevel: 10,
      themeTags: ['frontier'],
    });
    expect(epicFrontier.map((item) => item.id)).toEqual([
      'mythril-short-sword',
      'mythril-buckler',
    ]);
    expect(prototypeEquipmentRegistry.getDropPool({
      rarity: 'rare',
      minItemLevel: 1,
      maxItemLevel: 6,
      themeTags: ['frontier'],
    })).toEqual([]);
    expect(prototypeEquipmentRegistry.getDropPool({
      rarity: 'common',
      minItemLevel: 1,
      maxItemLevel: 10,
      themeTags: ['haunted'],
    })).toEqual([]);
    const hollowrootRare = prototypeEquipmentRegistry.getDropPool({
      rarity: 'rare', minItemLevel: 3, maxItemLevel: 10, themeTags: ['hollowroot'],
    });
    expect(hollowrootRare.map((item) => item.id)).toEqual([
      'steelbound-bow', 'steel-hammer', 'steel-rune-wand', 'steel-throwing-knives',
    ]);
    expect(hollowrootRare.every((item) => item.itemLevel === 7)).toBe(true);
  });
});
