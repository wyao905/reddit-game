import type { EquipmentInstance, EquipmentProfile } from '../equipment/profile.js';
import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import { salePrice } from '../equipment/shop.js';
import type { PendingEquipmentResolution } from './pending-equipment.js';

export function prepareMarketplaceSale(equipment: EquipmentProfile, pending: readonly EquipmentInstance[],
  resolution: PendingEquipmentResolution & { sellRewardInstanceIds?: readonly string[];
    sellInventoryInstanceIds?: readonly string[] }, unlocked: boolean) {
  const sellRewards = resolution.sellRewardInstanceIds ?? [];
  const sellInventory = resolution.sellInventoryInstanceIds ?? [];
  if ((sellRewards.length || sellInventory.length) && !unlocked) throw new Error('Build the Marketplace first.');
  if (new Set([...sellRewards, ...sellInventory]).size !== sellRewards.length + sellInventory.length ||
    sellRewards.some((id) => resolution.trashRewardInstanceIds.includes(id)) ||
    sellInventory.some((id) => resolution.trashInventoryInstanceIds.includes(id))) {
    throw new Error('Choose one action per item.');
  }
  const sold = [
    ...sellRewards.map((id) => pending.find((item) => item.instanceId === id)),
    ...sellInventory.map((id) => equipment.inventory.find((item) => item.instanceId === id)),
  ];
  if (sold.some((item) => !item)) throw new Error('Choose owned or pending equipment to sell.');
  return {
    earnedCrowns: sold.reduce((sum, item) => sum + salePrice(prototypeEquipmentRegistry.get(item!.definitionId),
      item!.upgradeLevel ?? 0, unlocked), 0),
    resolution: { ...resolution,
      trashRewardInstanceIds: [...resolution.trashRewardInstanceIds, ...sellRewards],
      trashInventoryInstanceIds: [...resolution.trashInventoryInstanceIds, ...sellInventory] },
  };
}
