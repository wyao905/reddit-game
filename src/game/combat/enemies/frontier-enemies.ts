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

export class GoblinSlingerModel extends FrontierHumanoidModel {
  readonly id = 'goblin-slinger';
  readonly name = 'Goblin Slinger';
  protected readonly baseExperience = 10;
  protected override readonly baseStats = { ...frontierLevelOneStats, maxHealth: 10, attack: 4, speed: 12 };
}

export class ForestBanditModel extends EnemyModel {
  readonly id = 'forest-bandit';
  readonly name = 'Forest Bandit';
  readonly minimumLevel = 1;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 10;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 17, attack: 5,
    defense: 1, criticalChance: 0.15, speed: 10 };
  protected readonly levelGains = frontierLevelGains;
}

export class ThornbackBoarModel extends BeastModel {
  readonly id = 'thornback-boar';
  readonly name = 'Thornback Boar';
  readonly minimumLevel = 1;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 11;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 20,
    attack: 4, defense: 2, speed: 8 };
  protected readonly levelGains = frontierLevelGains;
}

export class MossGolemModel extends EnemyModel {
  readonly id = 'moss-golem';
  readonly name = 'Moss Golem';
  readonly minimumLevel = 4;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 20;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 33,
    attack: 5, defense: 4, resistance: 2, speed: 6, criticalChance: 0 };
  protected readonly levelGains = frontierLevelGains;
}

export class GoblinWarleaderModel extends EnemyModel {
  readonly id = 'goblin-warleader';
  readonly name = 'Goblin Warleader';
  readonly minimumLevel = 4;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 22;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 25,
    attack: 6, defense: 2, speed: 11 };
  protected readonly levelGains = frontierLevelGains;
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
