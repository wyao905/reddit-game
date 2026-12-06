import { describe, expect, it } from 'vitest';
import { prototypeEquipmentRegistry } from './registry.js';
import {
  assertProfile,
  createDefinitionLoadoutSnapshot,
  createStarterEquipmentProfile,
  EQUIPMENT_INVENTORY_CAPACITY,
  highestEquippedItemLevel,
  migrateEquipmentProfile,
  replaceLoadouts,
  type EquipmentProfile,
} from './profile.js';

const members = ['member-1', 'member-2', 'member-3'];

describe('equipment profile', () => {
  it('creates the approved unequipped starter kit', () => {
    const profile = createStarterEquipmentProfile();
    expect(profile.inventory.map((item) => item.definitionId)).toEqual([
      'wooden-short-sword',
      'wooden-short-sword',
      'cask-lid-buckler',
      'gnarled-branch',
    ]);
    expect(createDefinitionLoadoutSnapshot(profile)).toEqual({
      'member-1': {}, 'member-3': {}, 'member-2': {},
    });
  });

  it('replaces the complete squad loadout with one revision', () => {
    const profile = replaceLoadouts(
      createStarterEquipmentProfile(),
      {
        'member-1': { mainHand: 'starter-short-sword-1' },
        'member-2': {
          mainHand: 'starter-short-sword-2',
          secondary: 'starter-cask-lid-buckler',
        },
        'member-3': { mainHand: 'starter-gnarled-branch' },
      },
      members,
      prototypeEquipmentRegistry,
      1,
      []
    );
    expect(profile.revision).toBe(1);
    expect(profile.inventory).toHaveLength(4);
    expect(profile.loadouts['member-2']).toEqual({
      mainHand: 'starter-short-sword-2',
      secondary: 'starter-cask-lid-buckler',
    });
  });

  it('returns the current profile when a loadout save changes nothing', () => {
    const starter = createStarterEquipmentProfile();
    const emptyLoadouts = { 'member-1': {}, 'member-2': {}, 'member-3': {} };
    const starterOrder = starter.inventory.map((item) => item.instanceId);
    expect(replaceLoadouts(starter, emptyLoadouts, members,
      prototypeEquipmentRegistry, 1, starterOrder)).toBe(starter);

    const equipped = replaceLoadouts(starter, {
      ...emptyLoadouts, 'member-1': { mainHand: 'starter-short-sword-1' },
    }, members, prototypeEquipmentRegistry, 1, starterOrder.slice(1));
    expect(replaceLoadouts(equipped, equipped.loadouts, members,
      prototypeEquipmentRegistry, 1, starterOrder.slice(1))).toBe(equipped);
    expect(equipped.revision).toBe(1);
  });

  it('rejects invalid or over-level loadouts', () => {
    const starter = withLongsword(createStarterEquipmentProfile());
    expect(() => replaceLoadouts(
      starter,
      { 'member-1': {}, 'member-2': {} },
      members,
      prototypeEquipmentRegistry,
      4,
      []
    )).toThrow('complete squad loadout');
    expect(() => replaceLoadouts(
      starter,
      {
        'member-1': { mainHand: 'starter-short-sword-1' },
        'member-2': { mainHand: 'starter-short-sword-1' },
        'member-3': {},
      },
      members,
      prototypeEquipmentRegistry,
      4,
      [
        'starter-short-sword-2',
        'starter-cask-lid-buckler',
        'starter-gnarled-branch',
        'test-longsword',
      ]
    )).toThrow('cannot be equipped twice');
    expect(() => replaceLoadouts(
      starter,
      {
        'member-1': {
          mainHand: 'test-longsword',
          secondary: 'starter-cask-lid-buckler',
        },
        'member-2': {}, 'member-3': {},
      },
      members,
      prototypeEquipmentRegistry,
      4,
      []
    )).toThrow('two-handed weapon and secondary equipment');
    expect(() => replaceLoadouts(
      starter,
      { 'member-1': { secondary: 'test-longsword' }, 'member-2': {}, 'member-3': {} },
      members,
      prototypeEquipmentRegistry,
      4,
      []
    )).toThrow('cannot be equipped in secondary');
    expect(() => replaceLoadouts(
      starter,
      { 'member-1': { mainHand: 'not-owned' }, 'member-2': {}, 'member-3': {} },
      members,
      prototypeEquipmentRegistry,
      4,
      []
    )).toThrow('not owned');
    expect(() => replaceLoadouts(
      starter,
      { 'member-1': { mainHand: 'test-longsword' }, 'member-2': {}, 'member-3': {} },
      members,
      prototypeEquipmentRegistry,
      1,
      []
    )).toThrow('requires squad level 4');
  });

  it('persists an exact client-provided order for unequipped items', () => {
    const starter = createStarterEquipmentProfile();
    const reordered = replaceLoadouts(
      starter,
      { 'member-1': {}, 'member-2': {}, 'member-3': {} },
      members,
      prototypeEquipmentRegistry,
      1,
      [
        'starter-gnarled-branch',
        'starter-short-sword-1',
        'starter-cask-lid-buckler',
        'starter-short-sword-2',
      ]
    );
    expect(reordered.inventory.map((item) => item.instanceId)).toEqual([
      'starter-gnarled-branch',
      'starter-short-sword-1',
      'starter-cask-lid-buckler',
      'starter-short-sword-2',
    ]);
    expect(() => replaceLoadouts(
      starter,
      { 'member-1': {}, 'member-2': {}, 'member-3': {} },
      members,
      prototypeEquipmentRegistry,
      1,
      ['starter-short-sword-1']
    )).toThrow('Inventory order must contain every unequipped item once.');
  });

  it('enforces 60 unequipped inventory slots without counting equipped items', () => {
    const atCapacity: EquipmentProfile = {
      schemaVersion: 5,
      revision: 0,
      inventory: Array.from(
        { length: EQUIPMENT_INVENTORY_CAPACITY + 1 },
        (_, index) => ({
          instanceId: `item-${index}`,
          definitionId: 'wooden-short-sword',
        })
      ),
      loadouts: { 'member-1': { mainHand: 'item-0' } },
    };
    expect(() => assertProfile(atCapacity)).not.toThrow();
    expect(() => assertProfile({ ...atCapacity, loadouts: { 'member-1': {} } }))
      .toThrow('cannot exceed 60 unequipped items');
  });

  it('migrates legacy slots and definition IDs without changing ownership', () => {
    const migrated = migrateEquipmentProfile({
      schemaVersion: 1,
      revision: 7,
      inventory: [
        { instanceId: 'blade', definitionId: 'copper-short-sword' },
        { instanceId: 'shield', definitionId: 'wooden-shield' },
        { instanceId: 'focus', definitionId: 'wooden-sceptre' },
        { instanceId: 'charm', definitionId: 'bone-talisman' },
      ],
      loadouts: {
        mara: { mainHand: 'blade', offHand: 'shield' },
        tavi: { mainHand: 'focus', offHand: 'charm' },
      },
    });
    expect(migrated.schemaVersion).toBe(5);
    expect(migrated.revision).toBe(7);
    expect(migrated.inventory).toEqual([
      { instanceId: 'blade', definitionId: 'copper-short-sword', upgradeLevel: 0 },
      { instanceId: 'shield', definitionId: 'copper-buckler', upgradeLevel: 0 },
      { instanceId: 'focus', definitionId: 'gnarled-branch', upgradeLevel: 0 },
      { instanceId: 'charm', definitionId: 'raven-claw-talisman', upgradeLevel: 0 },
    ]);
    expect(migrated.loadouts['member-1']).toEqual({
      mainHand: 'blade', secondary: 'shield',
    });
  });

  it('moves version 3 equipped instances to stable member IDs', () => {
    const old = { ...createStarterEquipmentProfile(), schemaVersion: 3,
      loadouts: { mara: { mainHand: 'starter-short-sword-1' }, oren: {}, tavi: {} } };
    const migrated = migrateEquipmentProfile(old);
    expect(migrated.loadouts['member-1']).toEqual({ mainHand: 'starter-short-sword-1' });
    expect(migrated.inventory).toEqual(old.inventory);
    expect(migrated.revision).toBe(old.revision);
  });

  it('repairs a saved profile with duplicate development test items', () => {
    const profile = createStarterEquipmentProfile();
    const duplicated = { instanceId: 'dev-catalog-copper-short-sword',
      definitionId: 'copper-short-sword', upgradeLevel: 0 };
    const stored = { ...profile, revision: 9,
      inventory: [...profile.inventory, duplicated, { ...duplicated }] };
    const repaired = migrateEquipmentProfile(stored);
    expect(repaired.inventory.filter((item) => item.instanceId === duplicated.instanceId)).toHaveLength(1);
    expect(repaired.revision).toBe(10);
    expect(repaired.devCatalogSeeded).toBe(true);
    expect(migrateEquipmentProfile(repaired)).toBe(repaired);
  });

  it('still rejects duplicate owned items outside the development catalog', () => {
    const profile = createStarterEquipmentProfile();
    expect(() => migrateEquipmentProfile({ ...profile,
      inventory: [...profile.inventory, { ...profile.inventory[0]! }] }))
      .toThrow('Equipment instance IDs must be unique');
  });

  it('derives the legacy squad level from the highest equipped item only', () => {
    const profile = withLongsword(createStarterEquipmentProfile());
    profile.loadouts['member-1'] = { mainHand: 'test-longsword' };
    expect(highestEquippedItemLevel(profile, prototypeEquipmentRegistry)).toBe(4);
    profile.loadouts['member-1'] = {};
    expect(highestEquippedItemLevel(profile, prototypeEquipmentRegistry)).toBe(1);
  });
});

function withLongsword(profile: EquipmentProfile): EquipmentProfile {
  return {
    ...profile,
    inventory: [
      ...profile.inventory,
      { instanceId: 'test-longsword', definitionId: 'copper-longsword' },
    ],
  };
}
