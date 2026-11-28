import { SkillModel } from './skill-model.js';

export class HealSkill extends SkillModel {
  readonly id = 'heal';
  readonly name = 'Heal';
  readonly description = 'Restore one ally based on the user’s Magic.';
}
