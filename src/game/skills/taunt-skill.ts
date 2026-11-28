import { SkillModel } from './skill-model.js';

export class TauntSkill extends SkillModel {
  readonly id = 'taunt';
  readonly name = 'Taunt';
  readonly description = 'Draw normal single-target enemy attacks.';
}
