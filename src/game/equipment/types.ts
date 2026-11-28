export type EquipmentSlot =
  | 'mainHand'
  | 'offHand'
  | 'head'
  | 'chest'
  | 'leggings'
  | 'accessory';

export type Handedness = 'one-handed' | 'two-handed';

export interface EquipmentStatBonuses {
  attack?: number;
  defense?: number;
  magic?: number;
  resistance?: number;
  maxHealth?: number;
  blockChance?: number;
}

export interface EquipmentDefinition {
  id: string;
  name: string;
  allowedSlots: EquipmentSlot[];
  handedness?: Handedness;
  bonuses: EquipmentStatBonuses;
  skillIds: string[];
}

export type EquipmentLoadout = Partial<
  Record<EquipmentSlot, string>
>;
