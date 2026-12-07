import { SkillModel } from './skill-model.js';

export class ArcBoltSkill extends SkillModel {
  readonly id = 'arc-bolt';
  readonly name = 'Arc Bolt';
  readonly description = 'Strike one enemy for 140% magic damage.';
  readonly iconKey = 'wand' as const;
  readonly cooldownRounds = 0;
  readonly targeting = { side: 'enemy', selection: 'single', canTargetSelf: false, livingOnly: true } as const;
  readonly effect = { kind: 'damage', multiplier: 1.4, damageType: 'magic' } as const;
}
