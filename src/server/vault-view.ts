import type { EquipmentProfile } from '../game/equipment/profile.js';
import { VAULT_CAPACITY, type VaultProfile } from '../game/equipment/vault.js';
import type { VaultView } from '../shared/api.js';
import { createEquipmentInventoryItemView } from './equipment-view.js';

export function createVaultView(equipment: EquipmentProfile, vault: VaultProfile,
  unlocked: boolean): VaultView {
  const equipped = new Set(Object.values(equipment.loadouts).flatMap((loadout) => Object.values(loadout)));
  return {
    unlocked, capacity: VAULT_CAPACITY, vaultRevision: vault.revision,
    equipmentRevision: equipment.revision,
    inventory: equipment.inventory.filter((item) => !equipped.has(item.instanceId))
      .map((item) => createEquipmentInventoryItemView(item)),
    items: unlocked ? vault.items.map((item) => createEquipmentInventoryItemView(item)) : [],
  };
}
