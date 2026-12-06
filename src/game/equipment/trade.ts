import { EQUIPMENT_INVENTORY_CAPACITY, type EquipmentProfile } from './profile.js';
import { prototypeEquipmentRegistry } from './registry.js';
import { purchasePrice, salePrice, shopForItem, shopStock } from './shop.js';
import type { ProgressionProfile } from '../progression/profile.js';
import { initiativeCompleted, type FactionProgress } from '../world/access.js';

export function buyEquipment(equipment: EquipmentProfile, profile: ProgressionProfile,
  progress: FactionProgress, definitionId: string, instanceId: string, shopId?: string) {
  const definition = shopStock(progress).find((item) => item.id === definitionId);
  if (!definition) throw new Error('This shop is locked or does not stock that equipment.');
  if (shopId && shopForItem(definitionId) !== shopId) throw new Error('Choose this shop’s equipment.');
  const price = purchasePrice(definition, initiativeCompleted(progress, 'marketplace'));
  if (profile.resources.crowns < price) throw new Error('Not enough Crowns.');
  const equippedCount = Object.values(equipment.loadouts).flatMap((loadout) => Object.values(loadout)).length;
  if (equipment.inventory.length - equippedCount >= EQUIPMENT_INVENTORY_CAPACITY) {
    throw new Error('Inventory is full.');
  }
  return {
    equipment: { ...equipment, revision: equipment.revision + 1,
      inventory: [...equipment.inventory, { instanceId, definitionId, upgradeLevel: 0 }] },
    profile: { ...profile, revision: profile.revision + 1,
      resources: { crowns: profile.resources.crowns - price } },
  };
}

export function sellEquipment(equipment: EquipmentProfile, profile: ProgressionProfile,
  progress: FactionProgress, instanceId: string) {
  const item = equipment.inventory.find((entry) => entry.instanceId === instanceId);
  if (!item) throw new Error('You do not own this equipment.');
  if (Object.values(equipment.loadouts).some((loadout) => Object.values(loadout).includes(instanceId))) {
    throw new Error('Unequip the item before selling it.');
  }
  const price = salePrice(prototypeEquipmentRegistry.get(item.definitionId), item.upgradeLevel ?? 0,
    initiativeCompleted(progress, 'marketplace'));
  return {
    soldItem: item,
    creditedCrowns: price,
    equipment: { ...equipment, revision: equipment.revision + 1,
      inventory: equipment.inventory.filter((entry) => entry.instanceId !== instanceId) },
    profile: { ...profile, revision: profile.revision + 1,
      resources: { crowns: profile.resources.crowns + price } },
  };
}
