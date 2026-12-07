import { SkillModel } from './skill-model.js';

export class VolleySkill extends SkillModel {
  readonly id = 'volley';
  readonly name = 'Volley';
  readonly description = 'Strike every enemy for 70% physical damage.';
  readonly iconKey = 'bow' as const;
  readonly cooldownRounds = 0;
  readonly targeting = { side: 'enemy', selection: 'all', canTargetSelf: false, livingOnly: true } as const;
  readonly effect = { kind: 'damage', multiplier: 0.7, damageType: 'physical' } as const;
}
