import { SkillModel } from './skill-model.js';

export class HealSkill extends SkillModel {
  override readonly upgradeTags = ['healing'] as const;
  readonly id = 'heal';
  readonly name = 'Heal';
  readonly description = 'Restore one ally based on the user’s Magic.';
  readonly iconKey = 'heal' as const;
  readonly cooldownRounds = 3;
  readonly targeting = {
    side: 'ally',
    selection: 'single',
    canTargetSelf: true,
    livingOnly: true,
  } as const;
  readonly effect = {
    kind: 'heal',
    magicMultiplier: 1.25,
  } as const;
}
