export type CombatSide = 'squad' | 'enemy';
export type DamageType = 'physical' | 'magic';

export interface CombatantDefinition {
  id: string;
  name: string;
  side: CombatSide;
  modelId?: string;
  maxHealth: number;
  attack: number;
  defense: number;
  magic: number;
  resistance: number;
  speed: number;
  criticalChance: number;
  criticalDamage: number;
  basicAttackType: DamageType;
  autoAbility?: { everyActions: number; label: string; multiplier: number; damageType: DamageType; target: 'all-squad' };
  blockChance?: number;
  availableSkillIds?: string[];
}

export interface EncounterDefinition {
  id: string;
  name: string;
  squad: CombatantDefinition[];
  enemies: CombatantDefinition[];
}
