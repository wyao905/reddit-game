import type { CombatantDefinition, DamageType } from '../types.js';

export interface EnemyStats {
  maxHealth: number;
  attack: number;
  defense: number;
  magic: number;
  resistance: number;
  speed: number;
  criticalChance: number;
  criticalDamage: number;
}

export abstract class EnemyModel {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly minimumLevel: number;
  abstract readonly maximumLevel: number;
  abstract readonly basicAttackType: DamageType;
  readonly autoAbility?: CombatantDefinition['autoAbility'];
  protected abstract readonly baseExperience: number;
  protected abstract readonly baseStats: EnemyStats;
  protected abstract readonly levelGains: readonly Partial<EnemyStats>[];

  supportsLevel(level: number): boolean {
    return Number.isInteger(level) && level >= this.minimumLevel && level <= this.maximumLevel;
  }

  experienceAtLevel(level: number): number {
    if (!this.supportsLevel(level)) throw new Error(`${this.name} does not support level ${level}.`);
    return Math.ceil((this.baseExperience + 2 * (level - 1)) / 2);
  }

  create(instanceId: string, level: number): CombatantDefinition {
    if (!this.supportsLevel(level)) {
      throw new Error(`${this.name} does not support level ${level}.`);
    }

    const stats = { ...this.baseStats };
    for (let nextLevel = 2; nextLevel <= level; nextLevel += 1) {
      const gains = this.levelGains[nextLevel - 2];
      if (!gains) throw new Error(`${this.name} has no stats for level ${nextLevel}.`);
      for (const key of Object.keys(gains) as Array<keyof EnemyStats>) {
        stats[key] += gains[key] ?? 0;
      }
    }
    assertStats(stats);

    return {
      id: instanceId,
      name: this.name,
      side: 'enemy',
      modelId: this.id,
      basicAttackType: this.basicAttackType,
      ...(this.autoAbility ? { autoAbility: this.autoAbility } : {}),
      ...stats,
    };
  }
}

function assertStats(scaled: EnemyStats): void {
  if (
    scaled.maxHealth <= 0 ||
    scaled.attack < 0 ||
    scaled.defense < 0 ||
    scaled.magic < 0 ||
    scaled.resistance < 0 ||
    scaled.speed < 0 ||
    scaled.criticalChance < 0 ||
    scaled.criticalChance > 1 ||
    scaled.criticalDamage < 1
  ) {
    throw new Error('Enemy scaling produced invalid stats.');
  }

}
