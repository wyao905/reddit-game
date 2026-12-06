import { EQUIPMENT_INVENTORY_CAPACITY, type EquipmentInstance, type EquipmentProfile } from './profile.js';
import { buyEquipment, sellEquipment } from './trade.js';
import type { ProgressionProfile } from '../progression/profile.js';
import type { FactionProgress } from '../world/access.js';

export const BUYBACK_CAPACITY = 30;
export const SHOP_VISIT_SECONDS = 30 * 60;
export const SHOP_IDS = ['armourer', 'tailor', 'weaponsmith', 'spellforge'] as const;
export type ShopId = typeof SHOP_IDS[number];

export interface ShopVisit {
  visitId: string;
  shopId: ShopId;
  expiresAt: number;
  buyback: Array<{ item: EquipmentInstance; price: number }>;
}

export function isShopId(value: unknown): value is ShopId {
  return SHOP_IDS.includes(value as ShopId);
}

export function createShopVisit(visitId: string, shopId: ShopId, now: number): ShopVisit {
  return { visitId, shopId, expiresAt: now + SHOP_VISIT_SECONDS * 1000, buyback: [] };
}

export function applyShopAction(
  action: 'buy' | 'sell' | 'buyback' | 'reorder',
  itemId: string | undefined,
  order: string[] | undefined,
  equipment: EquipmentProfile,
  profile: ProgressionProfile,
  progress: FactionProgress,
  visit: ShopVisit,
  newInstanceId: string,
) {
  if (action === 'buy') {
    if (!itemId) throw new Error('Choose equipment to buy.');
    const result = buyEquipment(equipment, profile, progress, itemId, newInstanceId, visit.shopId);
    return { ...result, visit };
  }
  if (action === 'sell') {
    if (!itemId) throw new Error('Choose equipment to sell.');
    if (visit.buyback.length >= BUYBACK_CAPACITY) throw new Error('Buyback is full.');
    const result = sellEquipment(equipment, profile, progress, itemId);
    return { equipment: result.equipment, profile: result.profile,
      visit: { ...visit, buyback: [...visit.buyback,
        { item: result.soldItem, price: result.creditedCrowns }] } };
  }
  if (action === 'buyback') {
    if (!itemId) throw new Error('Choose equipment to buy back.');
    const entry = visit.buyback.find((candidate) => candidate.item.instanceId === itemId);
    if (!entry) throw new Error('This equipment is no longer in Buyback.');
    if (profile.resources.crowns < entry.price) throw new Error('Not enough Crowns.');
    const alreadyOwned = equipment.inventory.find((item) => item.instanceId === itemId);
    if (alreadyOwned) {
      // Old development seeding recreated sold test items. Treat the existing copy as the returned item.
      if (!itemId.startsWith('dev-catalog-') || alreadyOwned.definitionId !== entry.item.definitionId) {
        throw new Error('This equipment is already owned.');
      }
      return { equipment,
        profile: { ...profile, revision: profile.revision + 1,
          resources: { crowns: profile.resources.crowns - entry.price } },
        visit: { ...visit, buyback: visit.buyback.filter((candidate) => candidate !== entry) } };
    }
    const equipped = new Set(Object.values(equipment.loadouts).flatMap((loadout) => Object.values(loadout)));
    if (equipment.inventory.filter((item) => !equipped.has(item.instanceId)).length >= EQUIPMENT_INVENTORY_CAPACITY) {
      throw new Error('Inventory is full.');
    }
    const firstEquipped = equipment.inventory.findIndex((item) => equipped.has(item.instanceId));
    const inventory = [...equipment.inventory];
    inventory.splice(firstEquipped < 0 ? inventory.length : firstEquipped, 0, entry.item);
    return { equipment: { ...equipment, revision: equipment.revision + 1, inventory },
      profile: { ...profile, revision: profile.revision + 1,
        resources: { crowns: profile.resources.crowns - entry.price } },
      visit: { ...visit, buyback: visit.buyback.filter((candidate) => candidate !== entry) } };
  }
  if (!Array.isArray(order) || order.some((id) => typeof id !== 'string')) {
    throw new Error('Choose an inventory order.');
  }
  const equipped = new Set(Object.values(equipment.loadouts).flatMap((loadout) => Object.values(loadout)));
  const movable = equipment.inventory.filter((item) => !equipped.has(item.instanceId));
  const byId = new Map(movable.map((item) => [item.instanceId, item]));
  if (order.length !== movable.length || new Set(order).size !== order.length ||
    order.some((id) => !byId.has(id))) throw new Error('Inventory order changed. Refresh and try again.');
  if (order.every((id, index) => id === movable[index]?.instanceId)) return { equipment, profile, visit };
  return { equipment: { ...equipment, revision: equipment.revision + 1,
    inventory: [...order.map((id) => byId.get(id)!), ...equipment.inventory.filter((item) => equipped.has(item.instanceId))] },
    profile, visit };
}
