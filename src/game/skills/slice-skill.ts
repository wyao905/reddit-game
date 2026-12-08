import { SkillModel } from './skill-model.js';

export class SliceSkill extends SkillModel {
  override readonly upgradeTags = ['blade'] as const;
  readonly id = 'slice';
  readonly name = 'Slice';
  readonly description = 'Deal 130% physical damage to one enemy.';
  readonly iconKey = 'slash' as const;
  readonly cooldownRounds = 3;
  readonly targeting = {
    side: 'enemy',
    selection: 'single',
    canTargetSelf: false,
    livingOnly: true,
  } as const;
  readonly effect = {
    kind: 'damage',
    multiplier: 1.3,
    damageType: 'physical',
  } as const;
}
