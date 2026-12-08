import type { DamageType } from '../combat/types.js';

export type SkillTargetSide = 'enemy' | 'ally' | 'self';
export type SkillTargetSelection = 'single' | 'all';
export type SkillIconKey = 'dagger' | 'slash' | 'heal' | 'shield' | 'spark' |
  'bow' | 'hammer' | 'wand' | 'knives';
export type SkillUpgradeTag = 'blade' | 'guard' | 'healing';

export interface SkillTargeting {
  side: SkillTargetSide;
  selection: SkillTargetSelection;
  canTargetSelf: boolean;
  livingOnly: boolean;
}

export type SkillEffect =
  | {
      kind: 'damage';
      multiplier: number;
      damageType: DamageType;
      hits?: number;
    }
  | {
      kind: 'heal';
      magicMultiplier: number;
    }
  | {
      kind: 'taunt';
    };

export abstract class SkillModel {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly iconKey: SkillIconKey;
  abstract readonly cooldownRounds: number;
  abstract readonly targeting: SkillTargeting;
  abstract readonly effect: SkillEffect;
  readonly upgradeTags: readonly SkillUpgradeTag[] = [];
}
