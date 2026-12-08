import { BeastModel } from './beast-model.js';
import { EnemyModel } from './enemy-model.js';
import { frontierLevelGains, frontierLevelOneStats } from './frontier-levels.js';

const hollowrootLevelGains = [...frontierLevelGains, { maxHealth: 5, attack: 2, defense: 1 }];

export class GoblinTrailguardModel extends EnemyModel {
  readonly id = 'goblin-trailguard';
  readonly name = 'Goblin Trailguard';
  readonly minimumLevel = 3;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 12;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 12, attack: 4, defense: 1, speed: 10 };
  protected readonly levelGains = hollowrootLevelGains;
}

export class MountainBoarModel extends BeastModel {
  readonly id = 'mountain-boar';
  readonly name = 'Mountain Boar';
  readonly minimumLevel = 3;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 12;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 18, attack: 4, defense: 1, speed: 8 };
  protected readonly levelGains = hollowrootLevelGains;
}

export class GoblinTrapperModel extends EnemyModel {
  readonly id = 'goblin-trapper';
  readonly name = 'Goblin Trapper';
  readonly minimumLevel = 3;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 14;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 14,
    attack: 5, defense: 1, speed: 12 };
  protected readonly levelGains = hollowrootLevelGains;
}

export class RidgeHawkModel extends BeastModel {
  readonly id = 'ridge-hawk';
  readonly name = 'Ridge Hawk';
  readonly minimumLevel = 3;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 13;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 9,
    attack: 4, speed: 15, criticalChance: 0.12 };
  protected readonly levelGains = hollowrootLevelGains;
}

export class GorgeWispModel extends EnemyModel {
  readonly id = 'gorge-wisp';
  readonly name = 'Gorge Wisp';
  readonly minimumLevel = 3;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'magic' as const;
  protected readonly baseExperience = 15;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 12,
    attack: 0, magic: 5, resistance: 4, speed: 12, criticalChance: 0.05 };
  protected readonly levelGains = [
    { maxHealth: 4, magic: 1 },
    { maxHealth: 4, magic: 1, resistance: 1 },
    { maxHealth: 4, magic: 1, resistance: 1 },
    { maxHealth: 4, magic: 1, resistance: 1 },
    { maxHealth: 5, magic: 1, resistance: 1 },
  ];
}

export class StoneGolemModel extends EnemyModel {
  readonly id = 'stone-golem';
  readonly name = 'Stone Golem';
  readonly minimumLevel = 5;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 25;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 40,
    attack: 7, defense: 5, resistance: 3, speed: 6, criticalChance: 0 };
  protected readonly levelGains = hollowrootLevelGains;
}

export class BridgeTrollModel extends EnemyModel {
  readonly id = 'bridge-troll';
  readonly name = 'Bridge Troll';
  readonly minimumLevel = 5;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 27;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 42,
    attack: 8, defense: 2, resistance: 1, speed: 7 };
  protected readonly levelGains = hollowrootLevelGains;
}
