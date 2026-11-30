import { describe, expect, it } from 'vitest';
import { prototypeEquipmentRegistry } from './registry.js';
import {
  assertProfile,
  createDefinitionLoadoutSnapshot,
  createStarterEquipmentProfile,
  EQUIPMENT_INVENTORY_CAPACITY,
  replaceLoadouts,
} from './profile.js';

const members = ['mara', 'oren', 'tavi'];

describe('equipment profile', () => {
  it('creates instance-based starter ownership and definition snapshots', () => {
    const profile = createStarterEquipmentProfile();
    expect(profile.inventory).toHaveLength(5);
    expect(createDefinitionLoadoutSnapshot(profile).mara).toEqual({
      mainHand: 'copper-short-sword',
      offHand: 'wooden-shield',
    });
  });

  it('replaces the complete squad loadout with one revision', () => {
    const profile = replaceLoadouts(
      createStarterEquipmentProfile(),
      {
        mara: { mainHand: 'starter-longsword' },
        oren: { mainHand: 'starter-short-sword', offHand: 'starter-shield' },
        tavi: { mainHand: 'starter-sceptre', offHand: 'starter-talisman' },
      },
      members,
      prototypeEquipmentRegistry
    );
    expect(profile.revision).toBe(1);
    expect(profile.inventory).toHaveLength(5);
    expect(profile.loadouts.mara).toEqual({ mainHand: 'starter-longsword' });
    expect(profile.loadouts.oren).toEqual({
      mainHand: 'starter-short-sword',
      offHand: 'starter-shield',
    });
  });

  it('rejects incomplete, duplicated, and conflicting squad loadouts', () => {
    const starter = createStarterEquipmentProfile();
    expect(() => replaceLoadouts(
      starter,
      { mara: {}, oren: {} },
      members,
      prototypeEquipmentRegistry
    )).toThrow('complete squad loadout');
    expect(() => replaceLoadouts(
      starter,
      {
        mara: { mainHand: 'starter-short-sword' },
        oren: { mainHand: 'starter-short-sword' },
        tavi: {},
      },
      members,
      prototypeEquipmentRegistry
    )).toThrow('cannot be equipped twice');
    expect(() => replaceLoadouts(
      starter,
      {
        mara: {
          mainHand: 'starter-longsword',
          offHand: 'starter-shield',
        },
        oren: {},
        tavi: {},
      },
      members,
      prototypeEquipmentRegistry
    )).toThrow('two-handed weapon and offhand');
    expect(() => replaceLoadouts(
      starter,
      {
        mara: { offHand: 'starter-longsword' },
        oren: {},
        tavi: {},
      },
      members,
      prototypeEquipmentRegistry
    )).toThrow('cannot be equipped in offHand');
    expect(() => replaceLoadouts(
      starter,
      {
        mara: { mainHand: 'not-owned' },
        oren: {},
        tavi: {},
      },
      members,
      prototypeEquipmentRegistry
    )).toThrow('not owned');
  });

  it('enforces 60 unequipped inventory slots without counting equipped items', () => {
    const atCapacity = {
      schemaVersion: 1,
      revision: 0,
      inventory: Array.from(
        { length: EQUIPMENT_INVENTORY_CAPACITY + 1 },
        (_, index) => ({
          instanceId: `item-${index}`,
          definitionId: 'copper-short-sword',
        })
      ),
      loadouts: { mara: { mainHand: 'item-0' } },
    };

    expect(() => assertProfile(atCapacity)).not.toThrow();
    expect(() => assertProfile({
      ...atCapacity,
      loadouts: { mara: {} },
    })).toThrow('cannot exceed 60 unequipped items');
  });
});
