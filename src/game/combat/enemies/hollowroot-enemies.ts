import { BeastModel } from './beast-model.js';
import { EnemyModel } from './enemy-model.js';
import { frontierLevelGains, frontierLevelOneStats } from './frontier-levels.js';

export class GoblinTrailguardModel extends EnemyModel {
  readonly id = 'goblin-trailguard';
  readonly name = 'Goblin Trailguard';
  readonly minimumLevel = 3;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 12;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 12, attack: 4, defense: 1, speed: 10 };
  protected readonly levelGains = [
    ...frontierLevelGains,
    { maxHealth: 5, attack: 2, defense: 1 },
  ];
}

export class MountainBoarModel extends BeastModel {
  readonly id = 'mountain-boar';
  readonly name = 'Mountain Boar';
  readonly minimumLevel = 3;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 12;
  protected readonly baseStats = { ...frontierLevelOneStats, maxHealth: 18, attack: 4, defense: 1, speed: 8 };
  protected readonly levelGains = [
    ...frontierLevelGains,
    { maxHealth: 5, attack: 2, defense: 1 },
  ];
}
