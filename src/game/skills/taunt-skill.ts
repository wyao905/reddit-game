import { SkillModel } from './skill-model.js';

export class TauntSkill extends SkillModel {
  override readonly upgradeTags = ['guard'] as const;
  readonly id = 'taunt';
  readonly name = 'Taunt';
  readonly description = 'Draw normal single-target enemy attacks.';
  readonly iconKey = 'shield' as const;
  readonly cooldownRounds = 3;
  readonly targeting = {
    side: 'self',
    selection: 'single',
    canTargetSelf: true,
    livingOnly: true,
  } as const;
  readonly effect = { kind: 'taunt' } as const;
}
