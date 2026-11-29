import { describe, expect, it } from 'vitest';
import { prototypeEquipmentRegistry } from './registry.js';
import {
  createDefinitionLoadoutSnapshot,
  createStarterEquipmentProfile,
  equipItem,
  unequipItem,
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

  it('moves one item instance between squad members without duplicating it', () => {
    const profile = equipItem(
      createStarterEquipmentProfile(),
      'oren',
      'mainHand',
      'starter-short-sword',
      members,
      prototypeEquipmentRegistry
    );
    expect(profile.loadouts.mara?.mainHand).toBeUndefined();
    expect(profile.loadouts.oren?.mainHand).toBe('starter-short-sword');
    expect(profile.inventory).toHaveLength(5);
  });

  it('clears hand conflicts in both directions', () => {
    let profile = equipItem(
      createStarterEquipmentProfile(),
      'mara',
      'mainHand',
      'starter-longsword',
      members,
      prototypeEquipmentRegistry
    );
    expect(profile.loadouts.mara?.offHand).toBeUndefined();
    profile = equipItem(
      profile,
      'mara',
      'offHand',
      'starter-shield',
      members,
      prototypeEquipmentRegistry
    );
    expect(profile.loadouts.mara?.mainHand).toBeUndefined();
    expect(profile.loadouts.mara?.offHand).toBe('starter-shield');
  });

  it('unequips without deleting ownership', () => {
    const profile = unequipItem(
      createStarterEquipmentProfile(),
      'mara',
      'mainHand',
      members
    );
    expect(profile.loadouts.mara?.mainHand).toBeUndefined();
    expect(
      profile.inventory.some((item) => item.instanceId === 'starter-short-sword')
    ).toBe(true);
  });
});
