import { describe, expect, it } from 'vitest';
import { createStarterEquipmentProfile } from './profile.js';
import { createVaultProfile, depositVaultItems, resolveRewardsIntoVault,
  withdrawVaultItem, VAULT_CAPACITY } from './vault.js';

function fullInventory() {
  const equipment = createStarterEquipmentProfile();
  equipment.inventory = Array.from({ length: 60 }, (_, index) =>
    ({ instanceId: `item-${index}`, definitionId: 'wooden-short-sword' }));
  return equipment;
}

describe('Vault storage', () => {
  it('stores only kept reward overflow after inventory fills', () => {
    const equipment = fullInventory();
    equipment.inventory.pop();
    const rewards = [
      { instanceId: 'reward-1', definitionId: 'wooden-short-sword' },
      { instanceId: 'reward-2', definitionId: 'wooden-short-sword' },
      { instanceId: 'reward-3', definitionId: 'wooden-short-sword' },
    ];
    const resolved = resolveRewardsIntoVault(equipment, createVaultProfile(), rewards, {
      inventoryOrder: equipment.inventory.map((item) => item.instanceId),
      trashRewardInstanceIds: ['reward-2'], trashInventoryInstanceIds: [],
    }, true);
    expect(resolved.equipment.inventory.at(-1)?.instanceId).toBe('reward-1');
    expect(resolved.vault.items.map((item) => item.instanceId)).toEqual(['reward-3']);
    expect(resolved.storedCount).toBe(1);
  });

  it('does not permit overflow before the building is complete or after the Vault fills', () => {
    const equipment = fullInventory();
    const rewards = [{ instanceId: 'reward', definitionId: 'wooden-short-sword' }];
    const resolution = { inventoryOrder: equipment.inventory.map((item) => item.instanceId),
      trashRewardInstanceIds: [], trashInventoryInstanceIds: [] };
    expect(() => resolveRewardsIntoVault(equipment, createVaultProfile(), rewards, resolution, false))
      .toThrow('cannot exceed 60');
    const vault = createVaultProfile();
    vault.items = Array.from({ length: VAULT_CAPACITY }, (_, index) =>
      ({ instanceId: `stored-${index}`, definitionId: 'wooden-short-sword' }));
    expect(() => resolveRewardsIntoVault(equipment, vault, rewards, resolution, true)).toThrow('Vault is full');
  });

  it('uses an inventory slot freed by trashing before storing overflow', () => {
    const equipment = fullInventory();
    const resolved = resolveRewardsIntoVault(equipment, createVaultProfile(),
      [{ instanceId: 'reward', definitionId: 'wooden-short-sword' }], {
        inventoryOrder: equipment.inventory.slice(1).map((item) => item.instanceId),
        trashRewardInstanceIds: [], trashInventoryInstanceIds: ['item-0'],
      }, true);
    expect(resolved.equipment.inventory).toHaveLength(60);
    expect(resolved.equipment.inventory.at(-1)?.instanceId).toBe('reward');
    expect(resolved.vault.items).toHaveLength(0);
  });

  it('moves owned unequipped items both ways without duplication', () => {
    const equipment = createStarterEquipmentProfile();
    const stored = depositVaultItems(equipment, createVaultProfile(), ['starter-short-sword-1']);
    expect(stored.equipment.inventory.some((item) => item.instanceId === 'starter-short-sword-1')).toBe(false);
    expect(stored.vault.items[0]?.instanceId).toBe('starter-short-sword-1');
    const withdrawn = withdrawVaultItem(stored.equipment, stored.vault, 'starter-short-sword-1');
    expect(withdrawn.equipment.inventory.filter((item) => item.instanceId === 'starter-short-sword-1'))
      .toHaveLength(1);
    expect(withdrawn.vault.items).toHaveLength(0);
  });

  it('rejects withdrawing into a full inventory', () => {
    const vault = createVaultProfile();
    vault.items = [{ instanceId: 'stored', definitionId: 'wooden-short-sword' }];
    expect(() => withdrawVaultItem(fullInventory(), vault, 'stored'))
      .toThrow('Inventory is full');
  });

  it('unequips and stores equipped items in the same change', () => {
    const equipment = createStarterEquipmentProfile();
    equipment.loadouts['member-1'] = { mainHand: 'starter-short-sword-1' };
    const result = depositVaultItems(equipment, createVaultProfile(), ['starter-short-sword-1']);
    expect(result.equipment.loadouts['member-1']?.mainHand).toBeUndefined();
    expect(result.equipment.inventory.some((item) => item.instanceId === 'starter-short-sword-1')).toBe(false);
    expect(result.vault.items[0]?.instanceId).toBe('starter-short-sword-1');
    expect(equipment.loadouts['member-1']?.mainHand).toBe('starter-short-sword-1');
  });

  it('rejects duplicate deposit IDs', () => {
    const equipment = createStarterEquipmentProfile();
    expect(() => depositVaultItems(equipment, createVaultProfile(),
      ['starter-short-sword-2', 'starter-short-sword-2'])).toThrow('unique');
  });
});
