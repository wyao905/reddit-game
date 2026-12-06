import {
  assertProfile,
  type EquipmentInstance,
  type EquipmentProfile,
} from '../equipment/profile.js';

export type PendingEquipmentReward = EquipmentInstance;

export interface PendingEquipmentResolution {
  inventoryOrder: readonly string[];
  trashRewardInstanceIds: readonly string[];
  trashInventoryInstanceIds: readonly string[];
}

export function resolvePendingEquipmentRewards(
  current: EquipmentProfile,
  pending: readonly PendingEquipmentReward[],
  resolution: PendingEquipmentResolution
): EquipmentProfile {
  assertProfile(current);
  if (pending.length === 0) {
    throw new Error('There are no equipment rewards to resolve.');
  }

  const pendingIds = uniqueIds(pending, 'Pending reward');
  const ownedIds = new Set(current.inventory.map((item) => item.instanceId));
  if (pending.some((item) => ownedIds.has(item.instanceId))) {
    throw new Error('A pending reward is already owned.');
  }

  const trashRewardIds = validatedSelection(
    resolution.trashRewardInstanceIds,
    pendingIds,
    'reward'
  );
  const trashInventoryIds = validatedSelection(
    resolution.trashInventoryInstanceIds,
    ownedIds,
    'inventory'
  );
  const equippedIds = new Set(
    Object.values(current.loadouts).flatMap((loadout) => Object.values(loadout))
  );
  if ([...trashInventoryIds].some((instanceId) => equippedIds.has(instanceId))) {
    throw new Error('Equipped items cannot be trashed from expedition results.');
  }
  const remainingIds = current.inventory
    .filter((item) => !equippedIds.has(item.instanceId) && !trashInventoryIds.has(item.instanceId))
    .map((item) => item.instanceId);
  if (
    resolution.inventoryOrder.length !== remainingIds.length ||
    new Set(resolution.inventoryOrder).size !== remainingIds.length ||
    resolution.inventoryOrder.some((id) => !remainingIds.includes(id))
  ) {
    throw new Error('Inventory order must contain every kept unequipped item once.');
  }
  const byId = new Map(current.inventory.map((item) => [item.instanceId, item]));

  const updated: EquipmentProfile = {
    ...current,
    revision: current.revision + 1,
    inventory: [
      ...resolution.inventoryOrder.map((id) => byId.get(id)!),
      ...current.inventory.filter((item) => equippedIds.has(item.instanceId)),
      ...pending
        .filter((item) => !trashRewardIds.has(item.instanceId))
        .map((item) => ({ ...item, upgradeLevel: item.upgradeLevel ?? 0 })),
    ],
    loadouts: Object.fromEntries(
      Object.entries(current.loadouts).map(([memberId, loadout]) => [
        memberId,
        { ...loadout },
      ])
    ),
  };
  assertProfile(updated);
  return updated;
}

function uniqueIds(
  items: readonly EquipmentInstance[],
  label: string
): Set<string> {
  const ids = items.map((item) => item.instanceId);
  const unique = new Set(ids);
  if (ids.some((id) => id.length === 0) || unique.size !== ids.length) {
    throw new Error(`${label} instance IDs must be unique.`);
  }
  return unique;
}

function validatedSelection(
  values: readonly string[],
  allowed: ReadonlySet<string>,
  label: string
): Set<string> {
  const selection = new Set(values);
  if (
    selection.size !== values.length ||
    values.some((instanceId) => !allowed.has(instanceId))
  ) {
    throw new Error(`Trash ${label} selection is invalid.`);
  }
  return selection;
}
