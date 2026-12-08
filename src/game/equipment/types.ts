export type EquipmentSlot =
  | 'mainHand'
  | 'secondary'
  | 'head'
  | 'chest'
  | 'leggings'
  | 'accessory';

export type HandUsage = 1 | 2;
export type WeaponClassification = 'physical' | 'magic' | 'ranged' | 'projectile' | 'melee' | 'defensive';

export type ItemRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary';

export interface EquipmentStatBonuses {
  attack?: number;
  defense?: number;
  magic?: number;
  resistance?: number;
  speed?: number;
  maxHealth?: number;
  blockChance?: number;
  criticalChance?: number;
  criticalDamage?: number;
}

export interface EquipmentDefinition {
  id: string;
  name: string;
  description: string;
  rarity: ItemRarity;
  itemLevel: number;
  baseSellPrice: number;
  themeTags: string[];
  allowedSlots: EquipmentSlot[];
  handUsage?: HandUsage;
  bonuses: EquipmentStatBonuses;
  skillIds: string[];
  classifications: WeaponClassification[];
}

export type EquipmentLoadout = Partial<
  Record<EquipmentSlot, string>
>;
