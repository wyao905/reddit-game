export const PRACTICE_MEMBER_IDS = ['mara', 'oren', 'tavi'] as const;
export type PracticeMemberId = (typeof PRACTICE_MEMBER_IDS)[number];

export const PRACTICE_MAIN_HANDS = [
  'wooden-short-sword',
  'wooden-longsword',
  'gnarled-branch',
] as const;
export type PracticeMainHand = (typeof PRACTICE_MAIN_HANDS)[number] | null;

export const PRACTICE_SECONDARY_HANDS = [
  'cask-lid-buckler',
  'chicken-bones',
] as const;
export type PracticeSecondaryHand = (typeof PRACTICE_SECONDARY_HANDS)[number] | null;

export interface PracticeLoadout {
  memberId: PracticeMemberId;
  mainHand: PracticeMainHand;
  secondary: PracticeSecondaryHand;
}

export const PRACTICE_BUFF_IDS = [
  'thorns',
  'echo-strike',
  'healing-pulse',
  'fleet',
  'vitality',
  'precision',
] as const;
export type PracticeBuffId = (typeof PRACTICE_BUFF_IDS)[number];
export type PracticeBuffRanks = Partial<Record<PracticeBuffId, number>>;

export interface PracticeUnit {
  id: string;
  name: string;
  side: 'squad' | 'enemy';
  health: number;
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

export interface PracticeAction {
  at: number;
  actorId: string;
  targetId: string;
  label: string;
  effect: 'damage' | 'heal' | 'taunt';
  amount: number;
  targetHealthAfter: number;
  critical?: boolean;
  blocked?: boolean;
}

export interface PracticeFight {
  number: number;
  name: string;
  result: 'victory' | 'defeat' | 'timeout';
  duration: number;
  units: PracticeUnit[];
  actions: PracticeAction[];
  squadHealth: Record<string, number>;
}

export interface PracticeRun {
  id: string;
  version: number;
  phase: 'choose' | 'complete';
  loadout: PracticeLoadout[];
  buffs: PracticeBuffRanks;
  offers: PracticeBuffId[];
  fight: PracticeFight;
}
