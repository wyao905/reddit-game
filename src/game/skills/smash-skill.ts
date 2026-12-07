import { SkillModel } from './skill-model.js';

export class SmashSkill extends SkillModel {
  readonly id = 'smash';
  readonly name = 'Smash';
  readonly description = 'Strike one enemy for 165% physical damage.';
  readonly iconKey = 'hammer' as const;
  readonly cooldownRounds = 0;
  readonly targeting = { side: 'enemy', selection: 'single', canTargetSelf: false, livingOnly: true } as const;
  readonly effect = { kind: 'damage', multiplier: 1.65, damageType: 'physical' } as const;
}
