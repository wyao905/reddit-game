import { frontierLevelGains, frontierLevelOneStats } from './frontier-levels.js';
import { WolfModel } from './wolf-model.js';

export class GreyWolfModel extends WolfModel {
  readonly id = 'grey-wolf';
  readonly name = 'Grey Wolf';
  readonly minimumLevel = 1;
  readonly maximumLevel = 5;
  readonly basicAttackType = 'physical' as const;
  protected readonly baseExperience = 8;
  protected readonly baseStats = frontierLevelOneStats;
  protected readonly levelGains = frontierLevelGains;
}
