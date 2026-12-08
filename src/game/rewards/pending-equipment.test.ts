import { describe, expect, it } from 'vitest';
import {
  createStarterEquipmentProfile,
  EQUIPMENT_INVENTORY_CAPACITY,
  type EquipmentProfile,
} from '../equipment/profile.js';
import { resolvePendingEquipmentRewards } from './pending-equipment.js';

describe('pending equipment rewards', () => {
  it('keeps unmarked rewards and trashes marked rewards and inventory items', () => {
    const current = createStarterEquipmentProfile();
    const updated = resolvePendingEquipmentRewards(
      current,
      [
        { instanceId: 'reward-1', definitionId: 'copper-short-sword' },
        { instanceId: 'reward-2', definitionId: 'copper-buckler' },
      ],
      {
        inventoryOrder: ['starter-gnarled-branch', 'starter-short-sword-2', 'starter-cask-lid-buckler'],
        trashRewardInstanceIds: ['reward-2'],
        trashInventoryInstanceIds: ['starter-short-sword-1'],
      }
    );

    expect(updated.revision).toBe(1);
    expect(updated.inventory.map((item) => item.instanceId)).toEqual([
      'starter-gnarled-branch',
      'starter-short-sword-2',
      'starter-cask-lid-buckler',
      'reward-1',
    ]);
    expect(current.inventory).toHaveLength(4);
  });

  it('rejects invalid selections and equipped-item disposal', () => {
    const current = createStarterEquipmentProfile();
    current.loadouts['member-1'] = { mainHand: 'starter-short-sword-1' };
    const pending = [
      { instanceId: 'reward-1', definitionId: 'copper-short-sword' },
    ];

    expect(() => resolvePendingEquipmentRewards(current, pending, {
      inventoryOrder: ['starter-short-sword-2', 'starter-cask-lid-buckler', 'starter-gnarled-branch'],
      trashRewardInstanceIds: ['unknown'],
      trashInventoryInstanceIds: [],
    })).toThrow('Trash reward selection is invalid.');
    expect(() => resolvePendingEquipmentRewards(current, pending, {
      inventoryOrder: ['starter-short-sword-2', 'starter-cask-lid-buckler', 'starter-gnarled-branch'],
      trashRewardInstanceIds: [],
      trashInventoryInstanceIds: ['starter-short-sword-1'],
    })).toThrow('Equipped items cannot be trashed');
  });

  it('saves the final grid order and appends kept rewards', () => {
    const current = createStarterEquipmentProfile();
    const updated = resolvePendingEquipmentRewards(current, [
      { instanceId: 'reward-1', definitionId: 'copper-short-sword' },
    ], {
      inventoryOrder: [
        'starter-gnarled-branch',
        'starter-short-sword-1',
        'starter-short-sword-2',
        'starter-cask-lid-buckler',
      ],
      trashRewardInstanceIds: [],
      trashInventoryInstanceIds: [],
    });
    expect(updated.inventory.map((item) => item.instanceId)).toEqual([
      'starter-gnarled-branch',
      'starter-short-sword-1',
      'starter-short-sword-2',
      'starter-cask-lid-buckler',
      'reward-1',
    ]);
  });

  it('atomically enforces the unequipped inventory capacity', () => {
    const full: EquipmentProfile = {
      schemaVersion: 5,
      revision: 0,
      inventory: Array.from(
        { length: EQUIPMENT_INVENTORY_CAPACITY },
        (_, index) => ({
          instanceId: `owned-${index}`,
          definitionId: 'wooden-short-sword',
        })
      ),
      loadouts: { 'member-1': {}, 'member-2': {}, 'member-3': {} },
    };
    const pending = [
      { instanceId: 'reward-1', definitionId: 'copper-short-sword' },
    ];

    expect(() => resolvePendingEquipmentRewards(full, pending, {
      inventoryOrder: full.inventory.map((item) => item.instanceId),
      trashRewardInstanceIds: [],
      trashInventoryInstanceIds: [],
    })).toThrow('cannot exceed 60 unequipped items');
    expect(() => resolvePendingEquipmentRewards(full, pending, {
      inventoryOrder: full.inventory.slice(1).map((item) => item.instanceId),
      trashRewardInstanceIds: [],
      trashInventoryInstanceIds: ['owned-0'],
    })).not.toThrow();
    expect(() => resolvePendingEquipmentRewards(full, pending, {
      inventoryOrder: ['owned-0'],
      trashRewardInstanceIds: [],
      trashInventoryInstanceIds: [],
    })).toThrow('Inventory order must contain every kept unequipped item once.');
  });
});
