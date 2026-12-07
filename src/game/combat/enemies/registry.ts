import { GreyWolfModel } from './grey-wolf-model.js';
import {
  BadlandHyenaModel, GnollScoutModel, GoblinScoutModel,
  SnowTrollScoutModel, SnowWolfModel,
} from './frontier-enemies.js';
import type { EnemyModel } from './enemy-model.js';
import { GoblinChieftainModel } from './goblin-chieftain-model.js';
import { GoblinTrailguardModel, MountainBoarModel } from './hollowroot-enemies.js';

export class EnemyRegistry {
  private readonly models: Map<string, EnemyModel>;

  constructor(models: readonly EnemyModel[]) {
    this.models = new Map(models.map((model) => [model.id, model]));
    if (this.models.size !== models.length) {
      throw new Error('Enemy model IDs must be unique.');
    }
  }

  get(id: string): EnemyModel {
    const model = this.models.get(id);
    if (!model) throw new Error(`Unknown enemy model "${id}".`);
    return model;
  }
}

export const prototypeEnemyRegistry = new EnemyRegistry([
  new GreyWolfModel(),
  new GoblinScoutModel(),
  new BadlandHyenaModel(),
  new GnollScoutModel(),
  new SnowWolfModel(),
  new SnowTrollScoutModel(),
  new GoblinChieftainModel(),
  new GoblinTrailguardModel(),
  new MountainBoarModel(),
]);
