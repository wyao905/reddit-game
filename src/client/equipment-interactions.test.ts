import { describe, expect, it } from 'vitest';
import type { EquipmentInventoryItemView } from '../shared/api.js';
import {
  canEquipItem,
  resolveEquipmentInteraction,
} from './equipment-interactions.js';

const sword: EquipmentInventoryItemView = {
  instanceId: 'sword-1',
  definitionId: 'copper-short-sword',
  name: 'Copper Short Sword',
  allowedSlots: ['mainHand'],
  handUsage: 1,
  bonuses: { attack: 2 },
};

describe('equipment interactions', () => {
  it('only accepts slots supported by the equipment definition', () => {
    expect(canEquipItem(sword, 'mainHand')).toBe(true);
    expect(canEquipItem(sword, 'offHand')).toBe(false);
  });

  it('turns a valid slot drop into an equip command', () => {
    expect(resolveEquipmentInteraction(sword, {
      kind: 'slot',
      memberId: 'mara',
      slot: 'mainHand',
    })).toEqual({
      action: 'equip',
      memberId: 'mara',
      slot: 'mainHand',
      instanceId: 'sword-1',
    });
  });

  it('turns an equipped item dropped in inventory into an unequip command', () => {
    expect(resolveEquipmentInteraction({
      ...sword,
      equipped: {
        memberId: 'mara',
        memberName: 'Mara',
        slot: 'mainHand',
      },
    }, { kind: 'inventory' })).toEqual({
      action: 'unequip',
      memberId: 'mara',
      slot: 'mainHand',
    });
  });

  it('ignores invalid and no-op moves', () => {
    expect(resolveEquipmentInteraction(sword, {
      kind: 'slot',
      memberId: 'mara',
      slot: 'offHand',
    })).toBeUndefined();
    expect(resolveEquipmentInteraction(sword, { kind: 'inventory' }))
      .toBeUndefined();
    expect(resolveEquipmentInteraction({
      ...sword,
      equipped: {
        memberId: 'mara',
        memberName: 'Mara',
        slot: 'mainHand',
      },
    }, {
      kind: 'slot',
      memberId: 'mara',
      slot: 'mainHand',
    })).toBeUndefined();
  });
});
