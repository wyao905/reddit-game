import { SkillModel } from './skill-model.js';

export class FlurrySkill extends SkillModel {
  override readonly upgradeTags = ['blade'] as const;
  readonly id = 'flurry';
  readonly name = 'Flurry';
  readonly description = 'Throw twice for 70% physical damage per hit.';
  readonly iconKey = 'knives' as const;
  readonly cooldownRounds = 0;
  readonly targeting = { side: 'enemy', selection: 'single', canTargetSelf: false, livingOnly: true } as const;
  readonly effect = { kind: 'damage', multiplier: 0.7, damageType: 'physical', hits: 2 } as const;
}
