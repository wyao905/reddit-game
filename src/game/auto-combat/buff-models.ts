import type { AutoCombatBuffId, AutoCombatBuffRanks, AutoCombatUnit } from '../../shared/auto-combat.js';
import type { SkillUpgradeTag } from '../skills/skill-model.js';

export interface AllyHitContext {
  at: number;
  wasTauntedTarget: boolean;
  damageAttacker: (amount: number, label: string) => void;
}

export interface DamageSkillContext {
  useCount: number;
  damageFollowUp: (multiplier: number, label: string) => void;
}

export interface HealSkillContext {
  healOtherAlly: (fraction: number, label: string) => void;
}

export interface SquadActionContext {
  at: number;
  actionCount: number;
  damageRandomEnemy: (amount: number, label: string) => void;
  healWeakestAlly: (amount: number, label: string) => void;
}

export interface AutoCombatBuffModel {
  id: AutoCombatBuffId;
  requiredSkillTag?: SkillUpgradeTag;
  applyStats?: (unit: AutoCombatUnit, rank: number) => void;
  onSelected?: (health: Record<string, number>, rank: number) => void;
  onAllyHit?: (context: AllyHitContext, rank: number) => void;
  onSquadAction?: (context: SquadActionContext, rank: number) => void;
  onDamageSkill?: (context: DamageSkillContext, rank: number) => void;
  onHealSkill?: (context: HealSkillContext, rank: number) => void;
}

export const autoCombatBuffModels: Record<AutoCombatBuffId, AutoCombatBuffModel> = {
  thorns: {
    id: 'thorns',
    onAllyHit: (context, rank) => context.damageAttacker(rank * 2, 'Thorn Guard'),
  },
  'echo-strike': {
    id: 'echo-strike',
    onSquadAction: (context, rank) => {
      if (context.actionCount % 4 === 0) context.damageRandomEnemy(rank * 4, 'Echo Strike');
    },
  },
  'healing-pulse': {
    id: 'healing-pulse',
    onSquadAction: (context, rank) => {
      if (context.actionCount % 4 === 0) context.healWeakestAlly(rank * 4, 'Healing Pulse');
    },
  },
  fleet: {
    id: 'fleet',
    applyStats: (unit, rank) => { unit.speed += rank * 2; },
  },
  vitality: {
    id: 'vitality',
    applyStats: (unit, rank) => { unit.maxHealth += rank * 8; },
    onSelected: (health) => {
      for (const memberId of Object.keys(health)) {
        if (health[memberId]! > 0) health[memberId]! += 8;
      }
    },
  },
  precision: {
    id: 'precision',
    applyStats: (unit, rank) => { unit.criticalChance += rank * 0.05; },
  },
  'blade-rhythm': {
    id: 'blade-rhythm', requiredSkillTag: 'blade',
    onDamageSkill: (context, rank) => {
      if (context.useCount % 3 === 0) context.damageFollowUp(rank * 0.5, 'Blade Rhythm');
    },
  },
  'shield-riposte': {
    id: 'shield-riposte', requiredSkillTag: 'guard',
    onAllyHit: (context, rank) => {
      if (context.wasTauntedTarget) context.damageAttacker(rank * 4, 'Shield Riposte');
    },
  },
  'restoration-echo': {
    id: 'restoration-echo', requiredSkillTag: 'healing',
    onHealSkill: (context, rank) => context.healOtherAlly(rank * 0.4, 'Restoration Echo'),
  },
};

export function activeAutoCombatBuffs(ranks: AutoCombatBuffRanks): Array<{ model: AutoCombatBuffModel; rank: number }> {
  return Object.entries(ranks).flatMap(([id, rank]) => {
    const model = autoCombatBuffModels[id as AutoCombatBuffId];
    return model && rank && rank > 0 ? [{ model, rank }] : [];
  });
}

export function applyAutoCombatBuffOnSelect(
  id: AutoCombatBuffId,
  health: Record<string, number>,
  newRank: number
): void {
  autoCombatBuffModels[id].onSelected?.(health, newRank);
}
