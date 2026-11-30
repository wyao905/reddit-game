import { describe, expect, it } from 'vitest';
import { prototypeEquipmentRegistry } from './registry.js';
import {
  assertProfile,
  createDefinitionLoadoutSnapshot,
  createStarterEquipmentProfile,
  EQUIPMENT_INVENTORY_CAPACITY,
  migrateEquipmentProfile,
  replaceLoadouts,
} from './profile.js';

const members = ['mara', 'oren', 'tavi'];

describe('equipment profile', () => {
  it('creates instance-based starter ownership and definition snapshots', () => {
    const profile = createStarterEquipmentProfile();
    expect(profile.inventory).toHaveLength(5);
    expect(createDefinitionLoadoutSnapshot(profile).mara).toEqual({
      mainHand: 'copper-short-sword',
      secondary: 'wooden-shield',
    });
  });

  it('replaces the complete squad loadout with one revision', () => {
    const profile = replaceLoadouts(
      createStarterEquipmentProfile(),
      {
        mara: { mainHand: 'starter-longsword' },
        oren: { mainHand: 'starter-short-sword', secondary: 'starter-shield' },
        tavi: { mainHand: 'starter-sceptre', secondary: 'starter-talisman' },
      },
      members,
      prototypeEquipmentRegistry
    );
    expect(profile.revision).toBe(1);
    expect(profile.inventory).toHaveLength(5);
    expect(profile.loadouts.mara).toEqual({ mainHand: 'starter-longsword' });
    expect(profile.loadouts.oren).toEqual({
      mainHand: 'starter-short-sword',
      secondary: 'starter-shield',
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
          secondary: 'starter-shield',
        },
        oren: {},
        tavi: {},
      },
      members,
      prototypeEquipmentRegistry
    )).toThrow('two-handed weapon and secondary equipment');
    expect(() => replaceLoadouts(
      starter,
      {
        mara: { secondary: 'starter-longsword' },
        oren: {},
        tavi: {},
      },
      members,
      prototypeEquipmentRegistry
    )).toThrow('cannot be equipped in secondary');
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
      schemaVersion: 2,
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

  it('migrates legacy off-hand profile data to the secondary slot', () => {
    const legacy = createStarterEquipmentProfile() as unknown as {
      schemaVersion: number;
      loadouts: Record<string, Record<string, string>>;
    };
    legacy.schemaVersion = 1;
    legacy.loadouts.mara = {
      mainHand: 'starter-short-sword',
      offHand: 'starter-shield',
    };

    const migrated = migrateEquipmentProfile(legacy);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.loadouts.mara).toEqual({
      mainHand: 'starter-short-sword',
      secondary: 'starter-shield',
    });
    expect('offHand' in migrated.loadouts.mara!).toBe(false);
  });
});
