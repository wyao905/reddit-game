export type CombatResult = 'victory' | 'defeat' | 'stalemate';
export type CombatSide = 'squad' | 'enemy';

export interface CombatantView {
  id: string;
  name: string;
  side: CombatSide;
  maxHealth: number;
  attack: number;
  defense: number;
  magic: number;
  resistance: number;
  speed: number;
  criticalChance: number;
  criticalDamage: number;
}

export interface CombatActionView {
  actorId: string;
  targetId: string;
  message: string;
  critical: boolean;
  blocked: boolean;
  effect: 'damage' | 'heal' | 'status';
  amount?: number;
  targetHealthAfter: number;
}

export interface CombatRoundView {
  number: number;
  actions: CombatActionView[];
  health: Record<string, number>;
}

export interface EncounterPreviewResponse {
  name: string;
  result: CombatResult;
  combatants: CombatantView[];
  rounds: CombatRoundView[];
}

export interface ApiErrorResponse {
  message: string;
}

export type ExpeditionStatus = 'active' | 'success' | 'failure';
export type ExpeditionAction = string;

export interface ExpeditionMemberView extends CombatantView {
  health: number;
  blockChance: number;
  equipment: EquipmentSlotView[];
  skills: EquipmentSkillView[];
}

export interface EquipmentSlotView {
  slot: 'mainHand' | 'secondary' | 'head' | 'chest' | 'leggings' | 'accessory';
  label: string;
  item?: {
    id: string;
    instanceId?: string;
    name: string;
  };
}

export interface EquipmentSkillView {
  id: string;
  name: string;
  description: string;
}

export interface EquipmentInventoryItemView {
  instanceId: string;
  definitionId: string;
  name: string;
  description: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  itemLevel: number;
  themeTags: string[];
  allowedSlots: EquipmentSlotView['slot'][];
  handUsage?: 1 | 2;
  bonuses: Record<string, number>;
  skills: EquipmentSkillView[];
  equipped?: {
    memberId: string;
    memberName: string;
    slot: EquipmentSlotView['slot'];
  };
}

export interface PreparationMemberView extends CombatantView {
  blockChance: number;
  baseStats: EquipmentPreviewStats;
  equipment: EquipmentSlotView[];
  skills: EquipmentSkillView[];
}

export interface EquipmentPreviewStats {
  maxHealth: number;
  attack: number;
  defense: number;
  magic: number;
  resistance: number;
  speed: number;
  criticalChance: number;
  criticalDamage: number;
  blockChance: number;
}

export interface PreparationView {
  revision: number;
  crowns: number;
  squadLevel: number;
  members: PreparationMemberView[];
  inventory: EquipmentInventoryItemView[];
}

export interface WorldView {
  factionChoice: { status: 'unselected' } | { status: 'selected'; factionId: string };
  factions: Array<{ id: string; name: string; description: string }>;
  areas: Array<{
    id: string;
    name: string;
    description: string;
    levelRange: { minimum: number; maximum: number };
    project?: { name: string; percent: number };
    available: boolean;
    playable: boolean;
    missing: string[];
  }>;
  canSwitchFaction: boolean;
}

export interface EquipmentLoadoutEntryRequest {
  slot: EquipmentSlotView['slot'];
  instanceId: string;
}

export interface EquipmentMemberLoadoutRequest {
  memberId: string;
  equipment: EquipmentLoadoutEntryRequest[];
}

export interface EquipmentLoadoutRequest {
  revision: number;
  inventoryOrder: string[];
  members: EquipmentMemberLoadoutRequest[];
}

export interface TurnCombatantView extends CombatantView {
  health: number;
}

export interface ExpeditionEventOptionView {
  action: ExpeditionAction;
  label: string;
  description: string;
}

export interface BasicAttackRequest {
  kind: 'basic-attack';
  actorId: string;
  targetId: string;
  version: number;
}

export interface SkillRequest {
  kind: 'skill';
  actorId: string;
  skillId: string;
  targetId: string;
  version: number;
}

export type CombatActionRequest = BasicAttackRequest | SkillRequest;

export interface CombatSkillView extends EquipmentSkillView {
  iconKey: 'dagger' | 'slash' | 'heal' | 'shield' | 'spark';
  cooldownRemaining: number;
  targeting: {
    side: 'enemy' | 'ally' | 'self';
    selection: 'single' | 'all';
    canTargetSelf: boolean;
    livingOnly: boolean;
  };
}

export interface TurnCombatView {
  name: string;
  round: number;
  version: number;
  currentActorId: string;
  combatants: TurnCombatantView[];
  skills: CombatSkillView[];
  recentActions: CombatActionView[];
}

export type ExpeditionStageView =
  | {
      kind: 'combat';
      combat: TurnCombatView;
    }
  | {
      kind: 'event';
      title: string;
      description: string;
      options: ExpeditionEventOptionView[];
    }
  | {
      kind: 'summary';
      title: string;
      description: string;
      details: string[];
    }
  | {
      kind: 'complete';
      crowns: number;
      rareRewards: string[];
      equipmentRewards: EquipmentInventoryItemView[];
      inventory: EquipmentInventoryItemView[];
      equipmentRevision?: number;
    };

export interface EquipmentRewardResolutionRequest {
  equipmentRevision: number;
  inventoryOrder: string[];
  trashRewardInstanceIds: string[];
  trashInventoryInstanceIds: string[];
}

export interface ExpeditionView {
  status: ExpeditionStatus;
  resultsAcknowledged: boolean;
  position: number;
  encounterCount: number;
  squad: ExpeditionMemberView[];
  stage: ExpeditionStageView;
  playback: CombatActionView[];
}

export interface ExpeditionActionRequest {
  position: number;
  action: ExpeditionAction | CombatActionRequest;
}

export interface ExpeditionAdvanceRequest {
  position: number;
}
