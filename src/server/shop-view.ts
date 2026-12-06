import type { EquipmentProfile } from '../game/equipment/profile.js';
import { purchasePrice, salePrice, shopForItem, shopStock } from '../game/equipment/shop.js';
import { prototypeEquipmentRegistry } from '../game/equipment/registry.js';
import type { ShopVisit } from '../game/equipment/shop-visit.js';
import type { ProgressionProfile } from '../game/progression/profile.js';
import { initiativeCompleted, type FactionProgress } from '../game/world/access.js';
import { factionInitiatives } from '../game/world/initiatives.js';
import type { ShopVisitView } from '../shared/api.js';
import { createEquipmentInventoryItemView } from './equipment-view.js';

export function createShopVisitView(equipment: EquipmentProfile, profile: ProgressionProfile,
  progress: FactionProgress, visit: ShopVisit): ShopVisitView {
  const equipped = new Set(Object.values(equipment.loadouts).flatMap((loadout) => Object.values(loadout)));
  return {
    shopId: visit.shopId,
    crowns: profile.resources.crowns,
    equipmentRevision: equipment.revision,
    progressionRevision: profile.revision,
    stock: shopStock(progress).filter((item) => shopForItem(item.id) === visit.shopId)
      .map((item) => ({ item: createEquipmentInventoryItemView({ instanceId: item.id,
        definitionId: item.id, upgradeLevel: 0 }),
        price: purchasePrice(item, initiativeCompleted(progress, 'marketplace')) })),
    inventory: equipment.inventory.filter((item) => !equipped.has(item.instanceId))
      .map((item) => ({ ...createEquipmentInventoryItemView(item),
        salePrice: salePrice(prototypeEquipmentRegistry.get(item.definitionId), item.upgradeLevel ?? 0,
          initiativeCompleted(progress, 'marketplace')) })),
    buyback: visit.buyback.map((entry) => ({ item: createEquipmentInventoryItemView(entry.item), price: entry.price })),
    levels: factionInitiatives(progress.factionId).filter((item) => item.id.startsWith(`${visit.shopId}-`))
      .map((item) => ({ id: item.id, kind: item.kind, name: item.name,
        description: item.description, targetCrowns: progress.funding[item.id]!.targetCrowns,
        contributedCrowns: progress.funding[item.id]!.contributedCrowns })),
  };
}
