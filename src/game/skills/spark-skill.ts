import { SkillModel } from './skill-model.js';

export class SparkSkill extends SkillModel {
  readonly id = 'spark';
  readonly name = 'Spark';
  readonly description = 'Deals 120% Magic damage to one enemy.';
  readonly iconKey = 'spark' as const;
  readonly cooldownRounds = 2;
  readonly targeting = {
    side: 'enemy',
    selection: 'single',
    canTargetSelf: false,
    livingOnly: true,
  } as const;
  readonly effect = {
    kind: 'damage',
    multiplier: 1.2,
    damageType: 'magic',
  } as const;
}
