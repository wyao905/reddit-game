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

export interface PracticeSquadMember extends Omit<PracticeUnit, 'side' | 'health'> {
  mainSkillId?: string;
  secondarySkillId?: string;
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
  schemaVersion: 2;
  id: string;
  version: number;
  phase: 'choose' | 'complete';
  squad: PracticeSquadMember[];
  buffs: PracticeBuffRanks;
  offers: PracticeBuffId[];
  fight: PracticeFight;
}
