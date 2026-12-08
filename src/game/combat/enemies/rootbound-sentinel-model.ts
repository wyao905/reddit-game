import { EnemyModel } from './enemy-model.js';

export class RootboundSentinelModel extends EnemyModel {
  readonly id = 'rootbound-sentinel';
  readonly name = 'Rootbound Sentinel';
  readonly minimumLevel = 6;
  readonly maximumLevel = 6;
  readonly basicAttackType = 'physical' as const;
  override readonly autoAbility = {
    everyActions: 3, label: 'Rootflare', multiplier: 0.75,
    damageType: 'magic' as const, target: 'all-squad' as const,
  };
  protected readonly baseExperience = 55;
  protected readonly baseStats = {
    maxHealth: 125, attack: 9, defense: 5, magic: 10, resistance: 6,
    speed: 8, criticalChance: 0.05, criticalDamage: 1.5,
  };
  protected readonly levelGains = [{}, {}, {}, {}, {}];
}
