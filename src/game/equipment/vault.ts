import { assertProfile, EQUIPMENT_INVENTORY_CAPACITY,
  type EquipmentInstance, type EquipmentProfile } from './profile.js';
import { resolvePendingEquipmentRewards,
  type PendingEquipmentResolution } from '../rewards/pending-equipment.js';

export const VAULT_CAPACITY = 300;

export interface VaultProfile {
  schemaVersion: 1;
  revision: number;
  items: EquipmentInstance[];
}

export function createVaultProfile(): VaultProfile {
  return { schemaVersion: 1, revision: 0, items: [] };
}

export function parseVaultProfile(value: unknown): VaultProfile {
  if (!value || typeof value !== 'object') throw new Error('Vault is invalid.');
  const vault = value as VaultProfile;
  if (vault.schemaVersion !== 1 || !Number.isSafeInteger(vault.revision) || vault.revision < 0 ||
    !Array.isArray(vault.items) || vault.items.length > VAULT_CAPACITY ||
    vault.items.some((item) => !item || typeof item.instanceId !== 'string' ||
      !item.instanceId || typeof item.definitionId !== 'string' || !item.definitionId) ||
    new Set(vault.items.map((item) => item.instanceId)).size !== vault.items.length) {
    throw new Error('Vault is invalid.');
  }
  return { ...vault, items: vault.items.map((item) => ({ ...item, upgradeLevel: item.upgradeLevel ?? 0 })) };
}

function assertSeparate(equipment: EquipmentProfile, vault: VaultProfile): void {
  assertProfile(equipment);
  parseVaultProfile(vault);
  const owned = new Set(equipment.inventory.map((item) => item.instanceId));
  if (vault.items.some((item) => owned.has(item.instanceId))) {
    throw new Error('An item cannot be in both inventory and Vault.');
  }
}

export function unequippedInventoryCount(equipment: EquipmentProfile): number {
  const equipped = new Set(Object.values(equipment.loadouts).flatMap((loadout) => Object.values(loadout)));
  return equipment.inventory.filter((item) => !equipped.has(item.instanceId)).length;
}

export function depositVaultItems(equipment: EquipmentProfile, vault: VaultProfile,
  instanceIds: readonly string[]): { equipment: EquipmentProfile; vault: VaultProfile } {
  assertSeparate(equipment, vault);
  const selected = new Set(instanceIds);
  if (!instanceIds.length || selected.size !== instanceIds.length ||
    instanceIds.some((id) => typeof id !== 'string' || !id)) {
    throw new Error('Choose unique equipment to send to the Vault.');
  }
  const depositing = equipment.inventory.filter((item) => selected.has(item.instanceId));
  if (depositing.length !== selected.size) throw new Error('Choose owned equipment to send to the Vault.');
  if (vault.items.length + depositing.length > VAULT_CAPACITY) throw new Error('Vault is full.');
  const updatedEquipment: EquipmentProfile = {
    ...equipment,
    revision: equipment.revision + 1,
    inventory: equipment.inventory.filter((item) => !selected.has(item.instanceId)),
    loadouts: Object.fromEntries(Object.entries(equipment.loadouts).map(([memberId, loadout]) => [
      memberId, Object.fromEntries(Object.entries(loadout).filter(([, id]) => !selected.has(id))),
    ])),
  };
  assertProfile(updatedEquipment);
  return {
    equipment: updatedEquipment,
    vault: { ...vault, revision: vault.revision + 1, items: [...vault.items, ...depositing] },
  };
}

export function withdrawVaultItem(equipment: EquipmentProfile, vault: VaultProfile,
  instanceId: string): { equipment: EquipmentProfile; vault: VaultProfile } {
  assertSeparate(equipment, vault);
  const item = vault.items.find((entry) => entry.instanceId === instanceId);
  if (!item) throw new Error('Choose equipment in your Vault.');
  if (unequippedInventoryCount(equipment) >= EQUIPMENT_INVENTORY_CAPACITY) {
    throw new Error('Inventory is full.');
  }
  const equipped = new Set(Object.values(equipment.loadouts).flatMap((loadout) => Object.values(loadout)));
  const firstEquipped = equipment.inventory.findIndex((entry) => equipped.has(entry.instanceId));
  const insertAt = firstEquipped < 0 ? equipment.inventory.length : firstEquipped;
  return {
    equipment: { ...equipment, revision: equipment.revision + 1,
      inventory: [...equipment.inventory.slice(0, insertAt), item, ...equipment.inventory.slice(insertAt)] },
    vault: { ...vault, revision: vault.revision + 1,
      items: vault.items.filter((entry) => entry.instanceId !== instanceId) },
  };
}

export function resolveRewardsIntoVault(
  equipment: EquipmentProfile, vault: VaultProfile,
  rewards: readonly EquipmentInstance[], resolution: PendingEquipmentResolution,
  unlocked: boolean
): { equipment: EquipmentProfile; vault: VaultProfile; storedCount: number } {
  assertSeparate(equipment, vault);
  const storedIds = new Set(vault.items.map((item) => item.instanceId));
  if (rewards.some((item) => storedIds.has(item.instanceId))) {
    throw new Error('A pending reward is already stored in Vault.');
  }
  const trashed = new Set(resolution.trashRewardInstanceIds);
  const kept = rewards.filter((item) => !trashed.has(item.instanceId));
  const freeInventory = EQUIPMENT_INVENTORY_CAPACITY - resolution.inventoryOrder.length;
  const overflow = unlocked ? kept.slice(Math.max(0, freeInventory)) : [];
  if (vault.items.length + overflow.length > VAULT_CAPACITY) throw new Error('Vault is full. Trash enough rewards.');
  const updated = resolvePendingEquipmentRewards(equipment, rewards, {
    ...resolution,
    trashRewardInstanceIds: [...resolution.trashRewardInstanceIds, ...overflow.map((item) => item.instanceId)],
  });
  return { equipment: updated, vault: overflow.length ? { ...vault, revision: vault.revision + 1,
    items: [...vault.items, ...overflow] } : vault, storedCount: overflow.length };
}
