import { SkillModel } from './skill-model.js';

export class StabSkill extends SkillModel {
  override readonly upgradeTags = ['blade'] as const;
  readonly id = 'stab';
  readonly name = 'Stab';
  readonly description = 'Deal 120% physical damage to one enemy.';
  readonly iconKey = 'dagger' as const;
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
    damageType: 'physical',
  } as const;
}
