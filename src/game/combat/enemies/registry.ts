import { GreyWolfModel } from './grey-wolf-model.js';
import {
  BadlandHyenaModel, ForestBanditModel, GnollScoutModel, GoblinScoutModel,
  GoblinSlingerModel, GoblinWarleaderModel, MossGolemModel, ThornbackBoarModel,
  SnowTrollScoutModel, SnowWolfModel,
} from './frontier-enemies.js';
import type { EnemyModel } from './enemy-model.js';
import { GoblinChieftainModel } from './goblin-chieftain-model.js';
import { BridgeTrollModel, GoblinTrapperModel, GoblinTrailguardModel, GorgeWispModel,
  MountainBoarModel, RidgeHawkModel, StoneGolemModel } from './hollowroot-enemies.js';
import { RootboundSentinelModel } from './rootbound-sentinel-model.js';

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
  new GoblinSlingerModel(),
  new ForestBanditModel(),
  new ThornbackBoarModel(),
  new MossGolemModel(),
  new GoblinWarleaderModel(),
  new BadlandHyenaModel(),
  new GnollScoutModel(),
  new SnowWolfModel(),
  new SnowTrollScoutModel(),
  new GoblinChieftainModel(),
  new GoblinTrailguardModel(),
  new MountainBoarModel(),
  new GoblinTrapperModel(),
  new RidgeHawkModel(),
  new GorgeWispModel(),
  new StoneGolemModel(),
  new BridgeTrollModel(),
  new RootboundSentinelModel(),
]);
