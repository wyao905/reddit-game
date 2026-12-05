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
  reconcileVaultDeposit,
  updateDraftInventoryOrder,
  type DraftLoadouts,
} from './equipment-interactions.js';

const sword = item('sword-1', ['mainHand'], { attack: 2 }, 1, 'Stab');
const shield = item('shield-1', ['secondary'], { defense: 2 }, 1, 'Taunt');
const longsword = item('longsword-1', ['mainHand'], { attack: 4 }, 2, 'Slice');
const inventory = [sword, shield, longsword];
const saved: DraftLoadouts = {
  'member-1': { mainHand: 'sword-1', secondary: 'shield-1' },
  'member-2': {},
  'member-3': {},
};

describe('equipment draft interactions', () => {
  it('keeps unsaved loadouts and reordering when unrelated items go to the Vault', () => {
    const draft = { ...saved, 'member-2': { mainHand: 'longsword-1' } };
    const result = reconcileVaultDeposit(draft, ['spare-1', 'spare-2', 'spare-3'], ['spare-2']);
    expect(result.draft).toBe(draft);
    expect(result.draft['member-2']).toEqual({ mainHand: 'longsword-1' });
    expect(result.inventoryOrder).toEqual(['spare-1', 'spare-3']);
    expect(() => reconcileVaultDeposit(draft, ['longsword-1'], ['longsword-1']))
      .toThrow('Equipped draft items');
  });
  it('previews attribute changes alongside equipment bonuses', () => {
    const member = baseMember();
    const preview = createMemberPreview(member, saved, inventory,
      { ...member.attributePoints, maxHealth: 2, attack: 1 });
    expect(preview.stats.maxHealth).toBe(110);
    expect(preview.stats.attack).toBe(13);
    expect(preview.stats.defense).toBe(11);
  });
  it('only accepts slots supported by the equipment definition', () => {
    expect(canEquipItem(sword, 'mainHand')).toBe(true);
    expect(canEquipItem(sword, 'secondary')).toBe(false);
    expect(canEquipItem({ ...sword, itemLevel: 4 }, 'mainHand', 1)).toBe(false);
  });

  it('moves equipment locally between members without changing the source', () => {
    const next = moveDraftItem(saved, sword, {
      kind: 'slot',
      memberId: 'member-2',
      slot: 'mainHand',
    }, inventory);
    expect(saved['member-1']?.mainHand).toBe('sword-1');
    expect(next['member-1']?.mainHand).toBeUndefined();
    expect(next['member-2']?.mainHand).toBe('sword-1');
  });

  it('resolves two-handed conflicts in both directions', () => {
    const withLongsword = moveDraftItem(saved, longsword, {
      kind: 'slot', memberId: 'member-1', slot: 'mainHand',
    }, inventory);
    expect(withLongsword['member-1']).toEqual({ mainHand: 'longsword-1' });

    const withShield = moveDraftItem(withLongsword, shield, {
      kind: 'slot', memberId: 'member-1', slot: 'secondary',
    }, inventory);
    expect(withShield['member-1']).toEqual({ secondary: 'shield-1' });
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
      { 'member-1': {}, 'member-2': {}, 'member-3': {} },
      { 'member-1': {}, 'member-2': {}, 'member-3': {} },
      'shield-1',
      { kind: 'inventory' }
    );
    expect(dropped).toEqual(['sword-1', 'longsword-1', 'shield-1']);
    expect(order).toEqual(['sword-1', 'shield-1', 'longsword-1']);
  });

  it('compacts equipped items and appends automatically displaced gear', () => {
    const after = moveDraftItem(saved, longsword, {
      kind: 'slot', memberId: 'member-1', slot: 'mainHand',
    }, inventory);
    expect(updateDraftInventoryOrder(
      ['longsword-1'],
      saved,
      after,
      'longsword-1',
      { kind: 'slot', memberId: 'member-1', slot: 'mainHand' }
    )).toEqual(['sword-1', 'shield-1']);
    expect(updateDraftInventoryOrder(
      ['longsword-1'],
      saved,
      after,
      'longsword-1',
      { kind: 'slot', memberId: 'member-1', slot: 'mainHand' },
      'sword-1'
    )).toEqual(['shield-1']);
  });

  it('identifies the item handed back after click-to-equip replacement', () => {
    expect(findPrimaryDisplacedItem(saved, longsword, {
      kind: 'slot', memberId: 'member-1', slot: 'mainHand',
    }, inventory)).toBe('sword-1');

    const withLongsword: DraftLoadouts = {
      ...saved,
      'member-2': { mainHand: 'longsword-1' },
    };
    expect(findPrimaryDisplacedItem(withLongsword, shield, {
      kind: 'slot', memberId: 'member-2', slot: 'secondary',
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
      kind: 'slot', memberId: 'member-2', slot: 'mainHand',
    }, inventory);
    expect(draftsEqual(saved, { ...saved }, ['member-1', 'member-2', 'member-3'])).toBe(true);
    expect(draftsEqual(saved, next, ['member-1', 'member-2', 'member-3'])).toBe(false);
    expect(createLoadoutRequest(
      4,
      next,
      ['longsword-1'],
      ['member-1', 'member-2', 'member-3']
    ))
      .toMatchObject({
        revision: 4,
        inventoryOrder: ['longsword-1'],
        members: [
          { memberId: 'member-1', equipment: [{ slot: 'secondary', instanceId: 'shield-1' }] },
          { memberId: 'member-2', equipment: [{ slot: 'mainHand', instanceId: 'sword-1' }] },
          { memberId: 'member-3', equipment: [] },
        ],
      });
  });

  it('derives and compares the visible inventory order', () => {
    const preparation = {
      revision: 0,
      progressionRevision: 0,
      crowns: 0,
      squadLevel: 1,
      experienceIntoLevel: 0,
      experienceToNextLevel: 100,
      members: [],
      inventory: [
        { ...sword, equipped: { memberId: 'member-1', memberName: 'Mara', slot: 'mainHand' as const } },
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
    id: 'member-1',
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
    attributePoints: { maxHealth: 0, attack: 0, defense: 0, magic: 0, resistance: 0 },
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
