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
  abstract readonly baseLevel: number;
  abstract readonly minimumLevel: number;
  abstract readonly maximumLevel: number;
  abstract readonly basicAttackType: DamageType;
  protected abstract readonly baseStats: EnemyStats;
  protected abstract readonly growthPerLevel: EnemyStats;

  supportsLevel(level: number): boolean {
    return level >= this.minimumLevel && level <= this.maximumLevel;
  }

  create(instanceId: string, level: number): CombatantDefinition {
    if (!this.supportsLevel(level)) {
      throw new Error(`${this.name} does not support level ${level}.`);
    }

    const levelDifference = level - this.baseLevel;
    const stats = scaleStats(
      this.baseStats,
      this.growthPerLevel,
      levelDifference
    );

    return {
      id: instanceId,
      name: this.name,
      side: 'enemy',
      basicAttackType: this.basicAttackType,
      ...stats,
    };
  }
}

function scaleStats(
  base: EnemyStats,
  growth: EnemyStats,
  levelDifference: number
): EnemyStats {
  const scaled: EnemyStats = {
    maxHealth: base.maxHealth + growth.maxHealth * levelDifference,
    attack: base.attack + growth.attack * levelDifference,
    defense: base.defense + growth.defense * levelDifference,
    magic: base.magic + growth.magic * levelDifference,
    resistance: base.resistance + growth.resistance * levelDifference,
    speed: base.speed + growth.speed * levelDifference,
    criticalChance:
      base.criticalChance + growth.criticalChance * levelDifference,
    criticalDamage:
      base.criticalDamage + growth.criticalDamage * levelDifference,
  };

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

  return scaled;
}
