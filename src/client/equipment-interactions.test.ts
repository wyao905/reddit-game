import { describe, expect, it } from 'vitest';
import type {
  EquipmentInventoryItemView,
  PreparationMemberView,
} from '../shared/api.js';
import {
  canEquipItem,
  changedPreviewStats,
  countUnequippedItems,
  createDraftInventoryOrder,
  createLoadoutRequest,
  createMemberPreview,
  draftsEqual,
  findDraftLocation,
  findPrimaryDisplacedItem,
  inventoryOrdersEqual,
  moveDraftItem,
  updateDraftInventoryOrder,
  type DraftLoadouts,
} from './equipment-interactions.js';

const sword = item('sword-1', ['mainHand'], { attack: 2 }, 1, 'Stab');
const shield = item('shield-1', ['secondary'], { defense: 2 }, 1, 'Taunt');
const longsword = item('longsword-1', ['mainHand'], { attack: 4 }, 2, 'Slice');
const inventory = [sword, shield, longsword];
const saved: DraftLoadouts = {
  mara: { mainHand: 'sword-1', secondary: 'shield-1' },
  oren: {},
  tavi: {},
};

describe('equipment draft interactions', () => {
  it('only accepts slots supported by the equipment definition', () => {
    expect(canEquipItem(sword, 'mainHand')).toBe(true);
    expect(canEquipItem(sword, 'secondary')).toBe(false);
    expect(canEquipItem({ ...sword, itemLevel: 4 }, 'mainHand', 1)).toBe(false);
  });

  it('moves equipment locally between members without changing the source', () => {
    const next = moveDraftItem(saved, sword, {
      kind: 'slot',
      memberId: 'oren',
      slot: 'mainHand',
    }, inventory);
    expect(saved.mara?.mainHand).toBe('sword-1');
    expect(next.mara?.mainHand).toBeUndefined();
    expect(next.oren?.mainHand).toBe('sword-1');
  });

  it('resolves two-handed conflicts in both directions', () => {
    const withLongsword = moveDraftItem(saved, longsword, {
      kind: 'slot', memberId: 'mara', slot: 'mainHand',
    }, inventory);
    expect(withLongsword.mara).toEqual({ mainHand: 'longsword-1' });

    const withShield = moveDraftItem(withLongsword, shield, {
      kind: 'slot', memberId: 'mara', slot: 'secondary',
    }, inventory);
    expect(withShield.mara).toEqual({ secondary: 'shield-1' });
  });

  it('moves equipped items back into inventory', () => {
    const next = moveDraftItem(saved, sword, { kind: 'inventory' }, inventory);
    expect(findDraftLocation(next, 'sword-1')).toBeUndefined();
  });

  it('reorders only when an item is dropped back into inventory', () => {
    const order = ['sword-1', 'shield-1', 'longsword-1'];
    const heldOrder = [...order];
    expect(heldOrder).toEqual(order);

    const dropped = updateDraftInventoryOrder(
      heldOrder,
      { mara: {}, oren: {}, tavi: {} },
      { mara: {}, oren: {}, tavi: {} },
      'shield-1',
      { kind: 'inventory' }
    );
    expect(dropped).toEqual(['sword-1', 'longsword-1', 'shield-1']);
    expect(order).toEqual(['sword-1', 'shield-1', 'longsword-1']);
  });

  it('compacts equipped items and appends automatically displaced gear', () => {
    const after = moveDraftItem(saved, longsword, {
      kind: 'slot', memberId: 'mara', slot: 'mainHand',
    }, inventory);
    expect(updateDraftInventoryOrder(
      ['longsword-1'],
      saved,
      after,
      'longsword-1',
      { kind: 'slot', memberId: 'mara', slot: 'mainHand' }
    )).toEqual(['sword-1', 'shield-1']);
    expect(updateDraftInventoryOrder(
      ['longsword-1'],
      saved,
      after,
      'longsword-1',
      { kind: 'slot', memberId: 'mara', slot: 'mainHand' },
      'sword-1'
    )).toEqual(['shield-1']);
  });

  it('identifies the item handed back after click-to-equip replacement', () => {
    expect(findPrimaryDisplacedItem(saved, longsword, {
      kind: 'slot', memberId: 'mara', slot: 'mainHand',
    }, inventory)).toBe('sword-1');

    const withLongsword: DraftLoadouts = {
      ...saved,
      oren: { mainHand: 'longsword-1' },
    };
    expect(findPrimaryDisplacedItem(withLongsword, shield, {
      kind: 'slot', memberId: 'oren', slot: 'secondary',
    }, inventory)).toBe('longsword-1');
  });

  it('counts only equipment that is not in a squad loadout', () => {
    expect(countUnequippedItems(saved, inventory)).toBe(1);
  });

  it('creates live stat and skill previews from the draft', () => {
    const member = baseMember();
    const preview = createMemberPreview(member, saved, inventory);
    expect(preview.stats).toMatchObject({ attack: 12, defense: 11 });
    expect(preview.skills.map((skill) => skill.name)).toEqual(['Stab', 'Taunt']);
    expect(changedPreviewStats(member.baseStats, preview.stats))
      .toEqual(['attack', 'defense']);
  });

  it('detects dirty drafts and serializes the complete squad', () => {
    const next = moveDraftItem(saved, sword, {
      kind: 'slot', memberId: 'oren', slot: 'mainHand',
    }, inventory);
    expect(draftsEqual(saved, { ...saved }, ['mara', 'oren', 'tavi'])).toBe(true);
    expect(draftsEqual(saved, next, ['mara', 'oren', 'tavi'])).toBe(false);
    expect(createLoadoutRequest(
      4,
      next,
      ['longsword-1'],
      ['mara', 'oren', 'tavi']
    ))
      .toMatchObject({
        revision: 4,
        inventoryOrder: ['longsword-1'],
        members: [
          { memberId: 'mara', equipment: [{ slot: 'secondary', instanceId: 'shield-1' }] },
          { memberId: 'oren', equipment: [{ slot: 'mainHand', instanceId: 'sword-1' }] },
          { memberId: 'tavi', equipment: [] },
        ],
      });
  });

  it('derives and compares the visible inventory order', () => {
    const preparation = {
      revision: 0,
      crowns: 0,
      squadLevel: 1,
      members: [],
      inventory: [
        { ...sword, equipped: { memberId: 'mara', memberName: 'Mara', slot: 'mainHand' as const } },
        shield,
        longsword,
      ],
    };
    expect(createDraftInventoryOrder(preparation)).toEqual([
      'shield-1',
      'longsword-1',
    ]);
    expect(inventoryOrdersEqual(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(inventoryOrdersEqual(['a', 'b'], ['b', 'a'])).toBe(false);
  });
});

function item(
  instanceId: string,
  allowedSlots: EquipmentInventoryItemView['allowedSlots'],
  bonuses: Record<string, number>,
  handUsage: 1 | 2,
  skillName: string
): EquipmentInventoryItemView {
  return {
    instanceId,
    definitionId: instanceId,
    name: instanceId,
    description: `${instanceId} description`,
    rarity: 'common',
    itemLevel: 1,
    themeTags: ['frontier'],
    allowedSlots,
    bonuses,
    handUsage,
    skills: [{ id: skillName.toLowerCase(), name: skillName, description: skillName }],
  };
}

function baseMember(): PreparationMemberView {
  return {
    id: 'mara',
    name: 'Mara',
    side: 'squad',
    maxHealth: 100,
    attack: 12,
    defense: 11,
    magic: 8,
    resistance: 9,
    speed: 10,
    criticalChance: 0.05,
    criticalDamage: 1.5,
    blockChance: 0.05,
    baseStats: {
      maxHealth: 100,
      attack: 10,
      defense: 9,
      magic: 8,
      resistance: 9,
      speed: 10,
      criticalChance: 0.05,
      criticalDamage: 1.5,
      blockChance: 0,
    },
    equipment: [],
    skills: [],
  };
}
