export type RewardGrant =
  | ResourceRewardGrant
  | ExperienceRewardGrant
  | EquipmentRewardGrant
  | ItemRewardGrant;

export interface ResourceRewardGrant {
  type: 'resource';
  resourceId: 'crowns';
  amount: number;
}

export interface ExperienceRewardGrant {
  type: 'experience';
  amount: number;
}

export interface EquipmentRewardGrant {
  type: 'equipment';
  definitionId: string;
}

export interface ItemRewardGrant {
  type: 'item';
  definitionId: string;
  quantity: number;
}

export interface RewardBundle {
  grants: RewardGrant[];
  rareDiscoveries: string[];
}
