import { BeastModel } from './beast-model.js';
import { EnemyModel, type EnemyStats } from './enemy-model.js';
import { WolfModel } from './wolf-model.js';

const growth: EnemyStats = {
  maxHealth: 4, attack: 2, defense: 1, magic: 0, resistance: 1,
  speed: 0, criticalChance: 0, criticalDamage: 0,
};
const standard: EnemyStats = {
  maxHealth: 24, attack: 9, defense: 2, magic: 0, resistance: 2,
  speed: 11, criticalChance: 0.1, criticalDamage: 1.5,
};

abstract class FrontierHumanoidModel extends EnemyModel {
  readonly baseLevel = 4;
  readonly minimumLevel = 4;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly growthPerLevel = growth;
  protected readonly baseStats = standard;
}

export class GoblinScoutModel extends FrontierHumanoidModel {
  readonly id = 'goblin-scout';
  readonly name = 'Goblin Scout';
  protected override readonly baseStats = { ...standard, maxHealth: 20, speed: 13 };
}

export class GnollScoutModel extends FrontierHumanoidModel {
  readonly id = 'gnoll-scout';
  readonly name = 'Gnoll Scout';
  protected override readonly baseStats = { ...standard, maxHealth: 27, attack: 10, speed: 9 };
}

export class SnowTrollScoutModel extends FrontierHumanoidModel {
  readonly id = 'snow-troll-scout';
  readonly name = 'Snow Troll Scout';
  protected override readonly baseStats = { ...standard, maxHealth: 32, attack: 11, speed: 8 };
}

export class BadlandHyenaModel extends BeastModel {
  readonly id = 'badland-hyena';
  readonly name = 'Badland Hyena';
  readonly baseLevel = 4;
  readonly minimumLevel = 4;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseStats = { ...standard, maxHealth: 22, speed: 12 };
  protected readonly growthPerLevel = growth;
}

export class SnowWolfModel extends WolfModel {
  readonly id = 'snow-wolf';
  readonly name = 'Snow Wolf';
  readonly baseLevel = 4;
  readonly minimumLevel = 4;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseStats = { ...standard, maxHealth: 26, resistance: 3 };
  protected readonly growthPerLevel = growth;
}
