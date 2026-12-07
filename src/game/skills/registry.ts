import { HealSkill } from './heal-skill.js';
import type { SkillModel } from './skill-model.js';
import { SliceSkill } from './slice-skill.js';
import { SparkSkill } from './spark-skill.js';
import { StabSkill } from './stab-skill.js';
import { TauntSkill } from './taunt-skill.js';
import { VolleySkill } from './volley-skill.js';
import { SmashSkill } from './smash-skill.js';
import { ArcBoltSkill } from './arc-bolt-skill.js';
import { FlurrySkill } from './flurry-skill.js';

export class SkillRegistry {
  private readonly models: Map<string, SkillModel>;

  constructor(models: readonly SkillModel[]) {
    this.models = new Map(models.map((model) => [model.id, model]));
    if (this.models.size !== models.length) {
      throw new Error('Skill model IDs must be unique.');
    }
  }

  get(id: string): SkillModel {
    const model = this.models.get(id);
    if (!model) throw new Error(`Unknown skill model "${id}".`);
    return model;
  }
}

export const prototypeSkillRegistry = new SkillRegistry([
  new StabSkill(),
  new TauntSkill(),
  new HealSkill(),
  new SliceSkill(),
  new SparkSkill(),
  new VolleySkill(),
  new SmashSkill(),
  new ArcBoltSkill(),
  new FlurrySkill(),
]);
