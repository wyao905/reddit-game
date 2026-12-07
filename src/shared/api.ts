import type { ExperienceResult } from './experience.js';
import type { AttributeAllocation } from './attributes.js';
import type { VisualEquipment } from './auto-combat.js';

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

export interface ApiErrorResponse {
  message: string;
}

export type ExpeditionStatus = 'active' | 'success' | 'failure';
export type ExpeditionAction = string;

export interface ExpeditionMemberView extends CombatantView {
  health: number;
  blockChance: number;
  visualEquipment?: VisualEquipment;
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
  salePrice?: number;
  equipped?: {
    memberId: string;
    memberName: string;
    slot: EquipmentSlotView['slot'];
  };
}

export interface PreparationMemberView extends CombatantView {
  blockChance: number;
  baseStats: EquipmentPreviewStats;
  attributePoints: AttributeAllocation;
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
  progressionRevision: number;
  crowns: number;
  squadLevel: number;
  experienceIntoLevel: number;
  experienceToNextLevel: number | null;
  members: PreparationMemberView[];
  inventory: EquipmentInventoryItemView[];
}

export interface AttributeAllocationRequest {
  revision: number;
  members: Array<{ memberId: string; points: AttributeAllocation }>;
}

export interface WorldView {
  expeditionsRemaining: number;
  expeditionDailyLimit: number;
  areas: Array<{
    id: string;
    name: string;
    description: string;
    levelRange: { minimum: number; maximum: number };
    project?: { name: string; percent: number };
    available: boolean;
    playable: boolean;
    boss?: { unlocked: boolean; cleared: boolean };
    missing: string[];
  }>;
  archiveUnlocked: boolean;
}

export interface FactionWorksView {
  factionName: string;
  crowns: number;
  progressionRevision: number;
  equipmentRevision: number;
  initiatives: Array<{
    id: string;
    kind: 'route' | 'building';
    name: string;
    description: string;
    targetCrowns: number;
    contributedCrowns: number;
  }>;
}

export interface ShopVisitView {
  shopId: 'armourer' | 'tailor' | 'weaponsmith' | 'spellforge';
  crowns: number;
  equipmentRevision: number;
  progressionRevision: number;
  stock: Array<{ item: EquipmentInventoryItemView; price: number }>;
  inventory: EquipmentInventoryItemView[];
  buyback: Array<{ item: EquipmentInventoryItemView; price: number }>;
  levels: FactionWorksView['initiatives'];
}

export interface FactionContributionRequest {
  initiativeId: string;
  requestedCrowns: number;
  requestId: string;
  progressionRevision: number;
}

export interface FactionContributionResponse {
  works: FactionWorksView;
  chargedCrowns: number;
}

export interface VaultView {
  unlocked: boolean;
  capacity: number;
  vaultRevision: number;
  equipmentRevision: number;
  inventory: EquipmentInventoryItemView[];
  items: EquipmentInventoryItemView[];
}

export interface VaultStatusView {
  unlocked: boolean;
  capacity: number;
  stored: number;
  revision: number;
}

export interface VaultWithdrawalRequest {
  instanceId: string;
  vaultRevision: number;
  equipmentRevision: number;
}

export interface VaultDepositRequest {
  instanceIds: string[];
  vaultRevision: number;
  equipmentRevision: number;
}

export interface VaultDepositResponse {
  preparation: PreparationView;
  vaultRevision: number;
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

export interface ExpeditionEventOptionView {
  action: ExpeditionAction;
  label: string;
  description: string;
}

export type ExpeditionStageView =
  | {
      kind: 'auto-combat';
      fight: import('./auto-combat.js').AutoCombatFight;
      buffs: import('./auto-combat.js').AutoCombatBuffRanks;
    }
  | {
      kind: 'choose';
      offers: import('./auto-combat.js').AutoCombatBuffId[];
      buffs: import('./auto-combat.js').AutoCombatBuffRanks;
      fight?: import('./auto-combat.js').AutoCombatFight;
      summary?: { title: string; description: string; details: string[] };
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
      fight?: import('./auto-combat.js').AutoCombatFight;
    }
  | {
      kind: 'complete';
      bossVictory?: boolean;
      crowns: number;
      rareRewards: string[];
      equipmentRewards: EquipmentInventoryItemView[];
      inventory: EquipmentInventoryItemView[];
      equipmentRevision?: number;
      vault?: { capacity: number; stored: number };
      marketplaceUnlocked?: boolean;
      fight?: import('./auto-combat.js').AutoCombatFight;
      experienceResult?: ExperienceResult;
    };

export interface EquipmentRewardResolutionRequest {
  equipmentRevision: number;
  inventoryOrder: string[];
  trashRewardInstanceIds: string[];
  trashInventoryInstanceIds: string[];
  sellRewardInstanceIds?: string[];
  sellInventoryInstanceIds?: string[];
}

export interface ExpeditionView {
  status: ExpeditionStatus;
  resultsAcknowledged: boolean;
  areaId?: string;
  position: number;
  encounterCount: number;
  squad: ExpeditionMemberView[];
  stage: ExpeditionStageView;
}

export interface ExpeditionActionRequest {
  position: number;
  action: ExpeditionAction;
}

export interface ExpeditionAdvanceRequest {
  position: number;
}
