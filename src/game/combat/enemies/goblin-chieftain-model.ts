import { EnemyModel } from './enemy-model.js';

export class GoblinChieftainModel extends EnemyModel {
  readonly id = 'goblin-chieftain';
  readonly name = 'Goblin Chieftain';
  readonly minimumLevel = 5;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  override readonly autoAbility = {
    everyActions: 3, label: 'Battle Cry', multiplier: 0.8,
    damageType: 'physical' as const, target: 'all-squad' as const,
  };
  protected readonly baseExperience = 35;
  protected readonly baseStats = {
    maxHealth: 85, attack: 9, defense: 3, magic: 0, resistance: 2,
    speed: 9, criticalChance: 0.05, criticalDamage: 1.5,
  };
  protected readonly levelGains = [{}, {}, {}, {}];
}
