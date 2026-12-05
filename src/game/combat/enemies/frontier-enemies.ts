import { BeastModel } from './beast-model.js';
import { EnemyModel } from './enemy-model.js';
import { frontierLevelGains, frontierLevelOneStats } from './frontier-levels.js';
import { WolfModel } from './wolf-model.js';

abstract class FrontierHumanoidModel extends EnemyModel {
  readonly minimumLevel = 1;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly levelGains = frontierLevelGains;
  protected readonly baseStats = frontierLevelOneStats;
}

export class GoblinScoutModel extends FrontierHumanoidModel {
  readonly id = 'goblin-scout';
  readonly name = 'Goblin Scout';
  protected readonly baseExperience = 8;
  protected override readonly baseStats = { ...frontierLevelOneStats, maxHealth: 8, speed: 13 };
}

export class GnollScoutModel extends FrontierHumanoidModel {
  readonly id = 'gnoll-scout';
  readonly name = 'Gnoll Scout';
  protected readonly baseExperience = 12;
  protected override readonly baseStats = { ...frontierLevelOneStats, maxHealth: 15, attack: 4, speed: 9 };
}

export class SnowTrollScoutModel extends FrontierHumanoidModel {
  readonly id = 'snow-troll-scout';
  readonly name = 'Snow Troll Scout';
  protected readonly baseExperience = 15;
  protected override readonly baseStats = { ...frontierLevelOneStats, maxHealth: 20, attack: 5, speed: 8 };
}

export class BadlandHyenaModel extends BeastModel {
  readonly id = 'badland-hyena';
  readonly name = 'Badland Hyena';
  readonly minimumLevel = 1;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 10;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 10, speed: 12 };
  protected readonly levelGains = frontierLevelGains;
}

export class SnowWolfModel extends WolfModel {
  readonly id = 'snow-wolf';
  readonly name = 'Snow Wolf';
  readonly minimumLevel = 1;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 10;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 14 };
  protected readonly levelGains = [
    { maxHealth: 4, attack: 2, resistance: 1 },
    ...frontierLevelGains.slice(1),
  ];
}
