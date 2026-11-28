import type { EnemyStats } from './enemy-model.js';
import { WolfModel } from './wolf-model.js';

export class GreyWolfModel extends WolfModel {
  readonly id = 'grey-wolf';
  readonly name = 'Grey Wolf';
  readonly baseLevel = 4;
  readonly minimumLevel = 4;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseStats: EnemyStats = {
    maxHealth: 24,
    attack: 9,
    defense: 2,
    magic: 0,
    resistance: 2,
    speed: 11,
    criticalChance: 0.1,
    criticalDamage: 1.5,
  };
  protected readonly growthPerLevel: EnemyStats = {
    maxHealth: 4,
    attack: 2,
    defense: 1,
    magic: 0,
    resistance: 1,
    speed: 0,
    criticalChance: 0,
    criticalDamage: 0,
  };
}
