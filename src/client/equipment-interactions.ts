import type {
  EquipmentInventoryItemView,
  EquipmentLoadoutRequest,
  EquipmentPreviewStats,
  EquipmentSkillView,
  EquipmentSlotView,
  PreparationMemberView,
  PreparationView,
} from '../shared/api.js';
import { attributeIds, attributeStatBonus } from '../shared/attributes.js';

export type EquipmentDestination =
  | {
      kind: 'slot';
      memberId: string;
      slot: EquipmentSlotView['slot'];
    }
  | { kind: 'inventory' };

export type DraftLoadout = Partial<
  Record<EquipmentSlotView['slot'], string>
>;
export type DraftLoadouts = Record<string, DraftLoadout>;
export type DraftInventoryOrder = string[];

export function reconcileVaultDeposit(draft: DraftLoadouts, inventoryOrder: DraftInventoryOrder,
  depositedIds: readonly string[]): { draft: DraftLoadouts; inventoryOrder: DraftInventoryOrder } {
  const deposited = new Set(depositedIds);
  return {
    draft: Object.fromEntries(Object.entries(draft).map(([memberId, loadout]) => [memberId,
      Object.fromEntries(Object.entries(loadout).filter(([, id]) => !deposited.has(id)))])),
    inventoryOrder: inventoryOrder.filter((id) => !deposited.has(id)),
  };
}

export interface MemberEquipmentPreview {
  stats: EquipmentPreviewStats;
  skills: EquipmentSkillView[];
}

export type PreviewStat = keyof EquipmentPreviewStats;

const previewStats: PreviewStat[] = [
  'maxHealth',
  'attack',
  'defense',
  'magic',
  'resistance',
  'speed',
  'criticalChance',
  'criticalDamage',
  'blockChance',
];

const equipmentSlots: EquipmentSlotView['slot'][] = [
  'mainHand',
  'secondary',
  'head',
  'chest',
  'leggings',
  'accessory',
];

export function canEquipItem(
  item: EquipmentInventoryItemView,
  slot: EquipmentSlotView['slot'],
  squadLevel = Number.POSITIVE_INFINITY
): boolean {
  return item.allowedSlots.includes(slot) && item.itemLevel <= squadLevel;
}

export function createDraftLoadouts(
  preparation: PreparationView
): DraftLoadouts {
  return Object.fromEntries(preparation.members.map((member) => [
    member.id,
    Object.fromEntries(
      member.equipment.flatMap((slot) =>
        slot.item?.instanceId ? [[slot.slot, slot.item.instanceId]] : []
      )
    ),
  ]));
}

export function createDraftInventoryOrder(
  preparation: PreparationView
): DraftInventoryOrder {
  return preparation.inventory.flatMap((item) =>
    item.equipped ? [] : [item.instanceId]
  );
}

export function updateDraftInventoryOrder(
  current: DraftInventoryOrder,
  before: DraftLoadouts,
  after: DraftLoadouts,
  itemId: string,
  destination: EquipmentDestination,
  carriedDisplacedItemId?: string
): DraftInventoryOrder {
  if (destination.kind === 'inventory') {
    return [...current.filter((id) => id !== itemId), itemId];
  }

  const equippedBefore = equippedIds(before);
  const equippedAfter = equippedIds(after);
  const next = current.filter((id) => id !== itemId);
  for (const id of equippedBefore) {
    if (
      !equippedAfter.has(id) &&
      id !== carriedDisplacedItemId &&
      !next.includes(id)
    ) {
      next.push(id);
    }
  }
  return next;
}

export function moveDraftItem(
  current: DraftLoadouts,
  item: EquipmentInventoryItemView,
  destination: EquipmentDestination,
  inventory: readonly EquipmentInventoryItemView[]
): DraftLoadouts {
  if (destination.kind === 'slot' && !canEquipItem(item, destination.slot)) {
    return current;
  }
  const location = findDraftLocation(current, item.instanceId);
  if (destination.kind === 'inventory') {
    if (!location) return current;
  } else if (
    location?.memberId === destination.memberId &&
    location.slot === destination.slot
  ) {
    return current;
  }

  const next = cloneDraft(current);
  for (const loadout of Object.values(next)) {
    for (const [slot, instanceId] of Object.entries(loadout)) {
      if (instanceId === item.instanceId) {
        delete loadout[slot as EquipmentSlotView['slot']];
      }
    }
  }
  if (destination.kind === 'inventory') return next;

  const loadout = next[destination.memberId] ?? {};
  if (destination.slot === 'mainHand' && item.handUsage === 2) {
    delete loadout.secondary;
  }
  if (destination.slot === 'secondary' && loadout.mainHand) {
    const mainHand = inventory.find(
      (candidate) => candidate.instanceId === loadout.mainHand
    );
    if (mainHand?.handUsage === 2) delete loadout.mainHand;
  }
  loadout[destination.slot] = item.instanceId;
  next[destination.memberId] = loadout;
  return next;
}

export function findPrimaryDisplacedItem(
  current: DraftLoadouts,
  item: EquipmentInventoryItemView,
  destination: EquipmentDestination,
  inventory: readonly EquipmentInventoryItemView[]
): string | undefined {
  if (destination.kind === 'inventory') return undefined;
  const loadout = current[destination.memberId] ?? {};
  const occupyingDestination = loadout[destination.slot];
  if (occupyingDestination && occupyingDestination !== item.instanceId) {
    return occupyingDestination;
  }
  if (
    destination.slot === 'mainHand' &&
    item.handUsage === 2 &&
    loadout.secondary !== item.instanceId
  ) {
    return loadout.secondary;
  }
  if (destination.slot === 'secondary' && loadout.mainHand) {
    const mainHand = inventory.find(
      (candidate) => candidate.instanceId === loadout.mainHand
    );
    if (mainHand?.handUsage === 2 && mainHand.instanceId !== item.instanceId) {
      return mainHand.instanceId;
    }
  }
  return undefined;
}

export function findDraftLocation(
  loadouts: DraftLoadouts,
  instanceId: string
): { memberId: string; slot: EquipmentSlotView['slot'] } | undefined {
  for (const [memberId, loadout] of Object.entries(loadouts)) {
    for (const [slot, equippedId] of Object.entries(loadout)) {
      if (equippedId === instanceId) {
        return { memberId, slot: slot as EquipmentSlotView['slot'] };
      }
    }
  }
  return undefined;
}

export function countUnequippedItems(
  loadouts: DraftLoadouts,
  inventory: readonly EquipmentInventoryItemView[]
): number {
  return inventory.filter(
    (item) => !findDraftLocation(loadouts, item.instanceId)
  ).length;
}

export function createMemberPreview(
  member: PreparationMemberView,
  loadouts: DraftLoadouts,
  inventory: readonly EquipmentInventoryItemView[],
  attributePoints = member.attributePoints
): MemberEquipmentPreview {
  const stats = { ...member.baseStats };
  for (const attribute of attributeIds) {
    stats[attribute] += attributeStatBonus(attribute,
      attributePoints[attribute] - member.attributePoints[attribute]);
  }
  const skills: EquipmentSkillView[] = [];
  for (const instanceId of Object.values(loadouts[member.id] ?? {})) {
    const item = inventory.find((candidate) => candidate.instanceId === instanceId);
    if (!item) continue;
    for (const stat of previewStats) {
      stats[stat] += item.bonuses[stat] ?? 0;
    }
    skills.push(...item.skills);
  }
  return { stats, skills };
}

export function changedPreviewStats(
  before: EquipmentPreviewStats,
  after: EquipmentPreviewStats
): PreviewStat[] {
  return previewStats.filter((stat) => before[stat] !== after[stat]);
}

export function draftsEqual(
  left: DraftLoadouts,
  right: DraftLoadouts,
  memberIds: readonly string[]
): boolean {
  return memberIds.every((memberId) => equipmentSlots.every(
    (slot) => left[memberId]?.[slot] === right[memberId]?.[slot]
  ));
}

export function inventoryOrdersEqual(
  left: readonly string[],
  right: readonly string[]
): boolean {
  return left.length === right.length &&
    left.every((instanceId, index) => instanceId === right[index]);
}

export function createLoadoutRequest(
  revision: number,
  loadouts: DraftLoadouts,
  inventoryOrder: readonly string[],
  memberIds: readonly string[]
): EquipmentLoadoutRequest {
  return {
    revision,
    inventoryOrder: [...inventoryOrder],
    members: memberIds.map((memberId) => ({
      memberId,
      equipment: equipmentSlots.flatMap((slot) => {
        const instanceId = loadouts[memberId]?.[slot];
        return instanceId ? [{ slot, instanceId }] : [];
      }),
    })),
  };
}

function equippedIds(loadouts: DraftLoadouts): Set<string> {
  return new Set(
    Object.values(loadouts).flatMap((loadout) => Object.values(loadout))
  );
}

function cloneDraft(loadouts: DraftLoadouts): DraftLoadouts {
  return Object.fromEntries(
    Object.entries(loadouts).map(([memberId, loadout]) => [
      memberId,
      { ...loadout },
    ])
  );
}
