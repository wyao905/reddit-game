import { describe, expect, it } from 'vitest';
import { equipmentCatalog } from './catalog.js';
import { prototypeEquipmentRegistry } from './registry.js';

describe('equipment catalog', () => {
  it('contains 38 unique frontier definitions', () => {
    expect(equipmentCatalog).toHaveLength(38);
    expect(new Set(equipmentCatalog.map((item) => item.id)).size).toBe(38);
    expect(equipmentCatalog.every((item) => item.themeTags.includes('frontier')))
      .toBe(true);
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
  });
});
