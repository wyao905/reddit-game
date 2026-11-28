import { SkillModel } from './skill-model.js';

export class StabSkill extends SkillModel {
  readonly id = 'stab';
  readonly name = 'Stab';
  readonly description = 'Deal 120% physical damage to one enemy.';
}
