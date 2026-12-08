import type { AutoCombatBuffId, AutoCombatBuffRanks, AutoCombatUnit } from '../../shared/auto-combat.js';
import type { SkillUpgradeTag } from '../skills/skill-model.js';
import type { WeaponClassification } from '../equipment/types.js';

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

export interface WeaponSkillContext {
  useCount: number;
  actorUseCount: number;
  multiplier: number;
  criticalChanceBonus: number;
  mitigationIgnore: number;
  totalDamage: number;
  healActor: (amount: number, label: string) => void;
  damageOtherEnemy: (multiplier: number, label: string) => void;
  damageOtherEnemies: (multiplier: number, label: string) => void;
  damageRandomEnemy: (multiplier: number, label: string) => void;
  repeatSkill: (multiplier: number, label: string) => void;
}

export interface WeaponHitContext {
  targetHealthRatio: number;
  multiplier: number;
  damageDealt: number;
  healActor: (amount: number, label: string) => void;
}

export interface AutoCombatBuffModel {
  id: AutoCombatBuffId;
  requiredSkillTag?: SkillUpgradeTag;
  requiredClassification?: WeaponClassification;
  applyStats?: (unit: AutoCombatUnit, rank: number) => void;
  onSelected?: (health: Record<string, number>, rank: number) => void;
  onAllyHit?: (context: AllyHitContext, rank: number) => void;
  onSquadAction?: (context: SquadActionContext, rank: number) => void;
  onDamageSkill?: (context: DamageSkillContext, rank: number) => void;
  onHealSkill?: (context: HealSkillContext, rank: number) => void;
  onWeaponSkillStart?: (context: WeaponSkillContext, rank: number) => void;
  onWeaponSkillEnd?: (context: WeaponSkillContext, rank: number) => void;
  onWeaponHitBefore?: (context: WeaponHitContext, rank: number) => void;
  onWeaponHitAfter?: (context: WeaponHitContext, rank: number) => void;
  onEnemyDefeated?: (healWeakestAlly: (amount: number, label: string) => void, rank: number) => void;
  onVictory?: (healAllLiving: (amount: number, label: string) => void, rank: number) => void;
  onFatalHit?: (rank: number) => number;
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
  'heavy-hit': { id: 'heavy-hit', requiredClassification: 'physical',
    onWeaponHitBefore: (hit, rank) => { if (hit.targetHealthRatio > 0.7) hit.multiplier += rank * 0.2; } },
  executioner: { id: 'executioner', requiredClassification: 'physical',
    onWeaponHitBefore: (hit, rank) => { if (hit.targetHealthRatio < 0.3) hit.multiplier += rank * 0.2; } },
  'arcane-echo': { id: 'arcane-echo', requiredClassification: 'magic',
    onWeaponSkillEnd: (skill, rank) => {
      if (skill.useCount % 3 === 0) skill.repeatSkill(rank * 0.25, 'Arcane Echo');
    } },
  'spell-surge': { id: 'spell-surge', requiredClassification: 'magic',
    onWeaponSkillStart: (skill, rank) => {
      if (skill.useCount % 3 === 0) skill.multiplier += rank * 0.25;
    } },
  'leeching-strike': { id: 'leeching-strike', requiredClassification: 'melee',
    onWeaponHitAfter: (hit, rank) => hit.healActor(Math.round(hit.damageDealt * rank * 0.1), 'Leeching Strike') },
  cleave: { id: 'cleave', requiredClassification: 'melee',
    onWeaponSkillEnd: (skill, rank) => skill.damageOtherEnemies(rank * 0.2, 'Cleave') },
  deadeye: { id: 'deadeye', requiredClassification: 'ranged',
    onWeaponSkillStart: (skill, rank) => { skill.criticalChanceBonus += rank * 0.05; } },
  'opening-volley': { id: 'opening-volley', requiredClassification: 'ranged',
    onWeaponSkillStart: (skill, rank) => {
      if (skill.actorUseCount === 1) skill.multiplier += rank * 0.3;
    } },
  pierce: { id: 'pierce', requiredClassification: 'projectile',
    onWeaponSkillStart: (skill, rank) => { skill.mitigationIgnore = Math.min(1, skill.mitigationIgnore + rank * 0.2); } },
  ricochet: { id: 'ricochet', requiredClassification: 'projectile',
    onWeaponSkillEnd: (skill, rank) => skill.damageOtherEnemy(rank * 0.3, 'Ricochet') },
  'shield-slam': { id: 'shield-slam', requiredClassification: 'defensive',
    onWeaponSkillEnd: (skill, rank) => skill.damageRandomEnemy(rank * 0.3, 'Shield Slam') },
  bulwark: { id: 'bulwark', requiredClassification: 'defensive',
    onWeaponSkillEnd: (skill, rank) => skill.healActor(rank * 2, 'Bulwark') },
  might: { id: 'might', applyStats: (unit, rank) => { unit.attack += rank * 2; } },
  spellcraft: { id: 'spellcraft', applyStats: (unit, rank) => { unit.magic += rank * 2; } },
  'iron-skin': { id: 'iron-skin', applyStats: (unit, rank) => { unit.defense += rank * 2; } },
  warding: { id: 'warding', applyStats: (unit, rank) => { unit.resistance += rank * 2; } },
  ferocity: { id: 'ferocity', applyStats: (unit, rank) => { unit.criticalDamage += rank * 0.15; } },
  steadfast: { id: 'steadfast', applyStats: (unit, rank) => {
    unit.blockChance = Math.min(0.75, unit.blockChance + rank * 0.05);
  } },
  aftercare: { id: 'aftercare', onVictory: (heal, rank) => heal(rank * 5, 'Aftercare') },
  'second-wind': { id: 'second-wind', onEnemyDefeated: (heal, rank) => heal(rank * 3, 'Second Wind') },
  'death-defiance': { id: 'death-defiance', onFatalHit: (rank) => rank * 5 },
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
