export const AUTO_COMBAT_BUFF_IDS = [
  'thorns',
  'echo-strike',
  'healing-pulse',
  'fleet',
  'vitality',
  'precision',
  'blade-rhythm',
  'shield-riposte',
  'restoration-echo',
  'heavy-hit', 'executioner', 'arcane-echo', 'spell-surge',
  'leeching-strike', 'cleave', 'deadeye', 'opening-volley',
  'pierce', 'ricochet', 'shield-slam', 'bulwark',
  'might', 'spellcraft', 'iron-skin', 'warding', 'ferocity',
  'steadfast', 'aftercare', 'second-wind', 'death-defiance',
] as const;
export type AutoCombatBuffId = (typeof AUTO_COMBAT_BUFF_IDS)[number];
export type AutoCombatBuffRanks = Partial<Record<AutoCombatBuffId, number>>;

export type VisualEquipment = Partial<Record<
  'mainHand' | 'secondary' | 'head' | 'chest' | 'leggings' | 'accessory', string
>>;

export interface AutoCombatUnit {
  id: string;
  name: string;
  side: 'squad' | 'enemy';
  modelId?: string;
  visualEquipment?: VisualEquipment;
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

export interface AutoCombatSquadMember extends Omit<AutoCombatUnit, 'side' | 'health'> {
  mainSkillId?: string;
  secondarySkillId?: string;
}

export interface AutoCombatAction {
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

export interface AutoCombatFight {
  number: number;
  name: string;
  result: 'victory' | 'defeat' | 'timeout';
  duration: number;
  units: AutoCombatUnit[];
  actions: AutoCombatAction[];
  squadHealth: Record<string, number>;
  defeatedEnemyIds?: string[];
}
