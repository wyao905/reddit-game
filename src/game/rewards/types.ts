export type RewardGrant =
  | ResourceRewardGrant
  | EquipmentRewardGrant
  | ItemRewardGrant;

export interface ResourceRewardGrant {
  type: 'resource';
  resourceId: 'supplies';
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
