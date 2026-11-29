import type {
  EquipmentInventoryItemView,
  EquipmentSlotView,
} from '../shared/api.js';

export type EquipmentDestination =
  | {
      kind: 'slot';
      memberId: string;
      slot: EquipmentSlotView['slot'];
    }
  | { kind: 'inventory' };

export type EquipmentInteraction =
  | {
      action: 'equip';
      memberId: string;
      slot: EquipmentSlotView['slot'];
      instanceId: string;
    }
  | {
      action: 'unequip';
      memberId: string;
      slot: EquipmentSlotView['slot'];
    };

export function canEquipItem(
  item: EquipmentInventoryItemView,
  slot: EquipmentSlotView['slot']
): boolean {
  return item.allowedSlots.includes(slot);
}

export function resolveEquipmentInteraction(
  item: EquipmentInventoryItemView,
  destination: EquipmentDestination
): EquipmentInteraction | undefined {
  if (destination.kind === 'inventory') {
    if (!item.equipped) return undefined;
    return {
      action: 'unequip',
      memberId: item.equipped.memberId,
      slot: item.equipped.slot,
    };
  }

  if (!canEquipItem(item, destination.slot)) return undefined;
  if (
    item.equipped?.memberId === destination.memberId &&
    item.equipped.slot === destination.slot
  ) {
    return undefined;
  }

  return {
    action: 'equip',
    memberId: destination.memberId,
    slot: destination.slot,
    instanceId: item.instanceId,
  };
}
