import type { CombatantDefinition } from '../combat/types.js';
import { createSeededRandom, type RandomSource } from '../random.js';
import { prototypeSkillRegistry } from '../skills/registry.js';
import type { SkillModel } from '../skills/skill-model.js';
import type { SkillUpgradeTag } from '../skills/skill-model.js';
import type { WeaponClassification } from '../equipment/types.js';
import { activeAutoCombatBuffs } from './buff-models.js';
import type { WeaponSkillContext, WeaponHitContext } from './buff-models.js';
import { skillClassifications } from './weapon-classifications.js';
import type {
  AutoCombatAction,
  AutoCombatBuffRanks,
  AutoCombatFight,
  AutoCombatSquadMember,
  AutoCombatUnit,
} from '../../shared/auto-combat.js';

export const AUTO_COMBAT_FIGHT_LIMIT_MS = 180_000;
const TAUNT_DURATION_MS = 3_000;
const ACTION_INTERVAL_AT_SPEED_TEN_MS = 1_500;

interface Fighter extends AutoCombatUnit {
  nextAt: number;
  tauntUntil: number;
  tauntOrder: number;
  mainSkill?: SkillModel;
  secondarySkill?: SkillModel;
  mainClassifications: readonly WeaponClassification[];
  secondaryClassifications: readonly WeaponClassification[];
  basicAttackType: 'physical' | 'magic';
  autoAbility?: CombatantDefinition['autoAbility'];
  enemyActionsTaken: number;
}

interface BuffRuntime {
  activeBuffs: ReturnType<typeof activeAutoCombatBuffs>;
  taggedSkillUses: Partial<Record<SkillUpgradeTag, number>>;
  classificationUses: Partial<Record<WeaponClassification, number>>;
  actorClassificationUses: Record<string, number>;
  deathDefianceUsed: boolean;
}

export function resolveAutoCombatFight(
  number: number,
  definition: { name: string; enemies: CombatantDefinition[] },
  squadSnapshot: AutoCombatSquadMember[],
  buffs: AutoCombatBuffRanks,
  startingHealth: Record<string, number> | undefined,
  seed: number
): AutoCombatFight {
  const random = createSeededRandom(seed);
  const activeBuffs = activeAutoCombatBuffs(buffs);
  const buffRuntime: BuffRuntime = { activeBuffs, taggedSkillUses: {}, classificationUses: {},
    actorClassificationUses: {}, deathDefianceUsed: false };
  const squad = squadSnapshot.map((entry) => createSquadFighter(entry, buffs, startingHealth));
  const enemies = definition.enemies.map(createEnemyFighter);
  const initialUnits = [...squad, ...enemies].map(toUnit);
  const actions: AutoCombatAction[] = [];
  let squadActions = 0;
  let tauntOrder = 0;
  let duration = 0;

  while (living(squad).length > 0 && living(enemies).length > 0) {
    const aliveEnemyIds = new Set(living(enemies).map((enemy) => enemy.id));
    const next = [...living(squad), ...living(enemies)].sort((a, b) =>
      a.nextAt - b.nextAt || (a.side === 'squad' ? -1 : 1) - (b.side === 'squad' ? -1 : 1)
    )[0]!;
    if (next.nextAt > AUTO_COMBAT_FIGHT_LIMIT_MS) {
      duration = AUTO_COMBAT_FIGHT_LIMIT_MS;
      break;
    }
    duration = next.nextAt;
    if (next.side === 'enemy') {
      next.enemyActionsTaken += 1;
      const taunter = living(squad)
        .filter((member) => member.tauntUntil > duration)
        .sort((a, b) => b.tauntOrder - a.tauntOrder)[0];
      const ability = next.autoAbility;
      const allTargetAttack = ability && next.enemyActionsTaken % ability.everyActions === 0;
      const targets = allTargetAttack ? living(squad) : [taunter ?? randomLiving(squad, random)];
      for (const target of targets) {
        useDamage(next, target, allTargetAttack ? ability.label : 'Attack',
          allTargetAttack ? ability.multiplier : 1,
          allTargetAttack ? ability.damageType : next.basicAttackType, duration, random, actions,
          { buffs: buffRuntime });
      }
      for (const { model, rank } of activeBuffs) {
        if (next.health <= 0) break;
        model.onAllyHit?.({
          at: duration,
          wasTauntedTarget: !allTargetAttack && taunter?.id === targets[0]?.id,
          damageAttacker: (amount, label) => recordDamage(`buff-${model.id}`, next, amount, label, duration, actions),
        }, rank);
      }
    } else {
      useMain(next, enemies, squad, duration, random, actions, buffRuntime);
      if (next.secondarySkill && (living(enemies).length > 0 || next.secondarySkill.effect.kind !== 'damage')) {
        useSkill(next, next.secondarySkill, next.secondaryClassifications,
          enemies, squad, duration, random, actions, ++tauntOrder, buffRuntime);
      }
      squadActions += 1;
      for (const { model, rank } of activeBuffs) {
        model.onSquadAction?.({
          at: duration,
          actionCount: squadActions,
          damageRandomEnemy: (amount, label) => {
            if (living(enemies).length > 0) recordDamage(`buff-${model.id}`, randomLiving(enemies, random), amount, label, duration, actions);
          },
          healWeakestAlly: (amount, label) => {
            if (living(squad).length > 0) recordHeal(`buff-${model.id}`, weakestLiving(squad), amount, label, duration, actions);
          },
        }, rank);
      }
    }
    for (const enemy of enemies) {
      if (!aliveEnemyIds.has(enemy.id) || enemy.health > 0) continue;
      for (const { model, rank } of activeBuffs) model.onEnemyDefeated?.((amount, label) => {
        if (living(squad).length > 0) recordHeal(`buff-${model.id}`, weakestLiving(squad), amount, label, duration, actions);
      }, rank);
    }
    next.nextAt += interval(next.speed);
  }

  if (living(enemies).length === 0) {
    for (const { model, rank } of activeBuffs) model.onVictory?.((amount, label) => {
      for (const member of living(squad)) recordHeal(`buff-${model.id}`, member, amount, label, duration, actions);
    }, rank);
  }

  return {
    number,
    name: definition.name,
    result: living(enemies).length === 0 ? 'victory' : living(squad).length === 0 ? 'defeat' : 'timeout',
    duration: Math.round(duration),
    units: initialUnits,
    actions,
    squadHealth: Object.fromEntries(squad.map((member) => [member.id, member.health])),
    defeatedEnemyIds: enemies.filter((enemy) => enemy.health <= 0).map((enemy) => enemy.id),
  };
}

function createSquadFighter(
  snapshot: AutoCombatSquadMember,
  buffs: AutoCombatBuffRanks,
  startingHealth: Record<string, number> | undefined
): Fighter {
  const base: AutoCombatUnit = {
    ...snapshot,
    side: 'squad',
    health: snapshot.maxHealth,
  };
  for (const { model, rank } of activeAutoCombatBuffs(buffs)) model.applyStats?.(base, rank);
  base.health = Math.min(base.maxHealth, startingHealth?.[base.id] ?? base.maxHealth);
  return {
    ...base,
    nextAt: interval(base.speed), tauntUntil: 0, tauntOrder: 0,
    basicAttackType: 'physical', enemyActionsTaken: 0,
    mainClassifications: skillClassifications(snapshot, 'mainHand'),
    secondaryClassifications: skillClassifications(snapshot, 'secondary'),
    ...(snapshot.mainSkillId ? { mainSkill: prototypeSkillRegistry.get(snapshot.mainSkillId) } : {}),
    ...(snapshot.secondarySkillId ? { secondarySkill: prototypeSkillRegistry.get(snapshot.secondarySkillId) } : {}),
  };
}

function createEnemyFighter(source: CombatantDefinition): Fighter {
  const unit: AutoCombatUnit = {
    id: source.id, name: source.name, side: 'enemy',
    ...(source.modelId ? { modelId: source.modelId } : {}),
    health: source.maxHealth, maxHealth: source.maxHealth,
    attack: source.attack, defense: source.defense, magic: source.magic,
    resistance: source.resistance, speed: source.speed,
    criticalChance: source.criticalChance, criticalDamage: source.criticalDamage,
    blockChance: source.blockChance ?? 0,
  };
  return {
    ...unit, nextAt: interval(unit.speed), tauntUntil: 0, tauntOrder: 0,
    basicAttackType: source.basicAttackType, enemyActionsTaken: 0,
    mainClassifications: [], secondaryClassifications: [],
    ...(source.autoAbility ? { autoAbility: source.autoAbility } : {}),
  };
}

function useMain(
  actor: Fighter, enemies: Fighter[], squad: Fighter[], at: number,
  random: RandomSource, actions: AutoCombatAction[], buffs: BuffRuntime
): void {
  if (actor.mainSkill) {
    useSkill(actor, actor.mainSkill, actor.mainClassifications,
      enemies, squad, at, random, actions, 0, buffs);
  } else {
    useDamage(actor, randomLiving(enemies, random), 'Punch', 1, 'physical', at, random, actions);
  }
}

function useSkill(
  actor: Fighter, skill: SkillModel, classifications: readonly WeaponClassification[],
  enemies: Fighter[], squad: Fighter[], at: number,
  random: RandomSource, actions: AutoCombatAction[], order: number, buffs: BuffRuntime
): void {
  const counts = new Map<WeaponClassification, { useCount: number; actorUseCount: number }>();
  for (const classification of classifications) {
    const useCount = (buffs.classificationUses[classification] ?? 0) + 1;
    buffs.classificationUses[classification] = useCount;
    const key = `${actor.id}:${classification}`;
    const actorUseCount = (buffs.actorClassificationUses[key] ?? 0) + 1;
    buffs.actorClassificationUses[key] = actorUseCount;
    counts.set(classification, { useCount, actorUseCount });
  }
  let lastTarget: Fighter | undefined;
  const skillContext: WeaponSkillContext = {
    useCount: 0, actorUseCount: 0, multiplier: 1, criticalChanceBonus: 0,
    mitigationIgnore: 0, totalDamage: 0,
    healActor: (amount, label) => recordHeal(`buff-${label.toLowerCase().replaceAll(' ', '-')}`,
      actor, amount, label, at, actions),
    damageOtherEnemy: (multiplier, label) => {
      const others = living(enemies).filter((enemy) => enemy !== lastTarget);
      if (others.length > 0) useDamage(actor, others[Math.floor(random.next() * others.length)]!,
        label, multiplier, skill.effect.kind === 'damage' ? skill.effect.damageType : 'physical',
        at, random, actions, { actionActorId: `buff-${label.toLowerCase().replaceAll(' ', '-')}` });
    },
    damageOtherEnemies: (multiplier, label) => {
      for (const enemy of living(enemies).filter((unit) => unit !== lastTarget))
        useDamage(actor, enemy, label, multiplier,
          skill.effect.kind === 'damage' ? skill.effect.damageType : 'physical', at, random, actions,
          { actionActorId: `buff-${label.toLowerCase().replaceAll(' ', '-')}` });
    },
    damageRandomEnemy: (multiplier, label) => {
      if (living(enemies).length > 0) useDamage(actor, randomLiving(enemies, random), label,
        multiplier, 'physical', at, random, actions,
        { actionActorId: `buff-${label.toLowerCase().replaceAll(' ', '-')}` });
    },
    repeatSkill: (multiplier, label) => {
      if (skill.effect.kind === 'damage') {
        for (const target of skill.targeting.selection === 'all' ? living(enemies) :
          living(enemies).length > 0 ? [lastTarget?.health ? lastTarget : randomLiving(enemies, random)] : []) {
          useDamage(actor, target, label, skill.effect.multiplier * multiplier,
            skill.effect.damageType, at, random, actions,
            { actionActorId: `buff-${label.toLowerCase().replaceAll(' ', '-')}` });
        }
      } else if (skill.effect.kind === 'heal' && living(squad).length > 0) {
        recordHeal(`buff-${label.toLowerCase().replaceAll(' ', '-')}`, weakestLiving(squad),
          Math.max(1, Math.round(actor.magic * skill.effect.magicMultiplier * multiplier)), label, at, actions);
      }
    },
  };
  const classifiedBuffs = buffs.activeBuffs.filter(({ model }) =>
    model.requiredClassification && counts.has(model.requiredClassification));
  for (const { model, rank } of classifiedBuffs) {
    const count = counts.get(model.requiredClassification!)!;
    skillContext.useCount = count.useCount;
    skillContext.actorUseCount = count.actorUseCount;
    model.onWeaponSkillStart?.(skillContext, rank);
  }
  if (skill.effect.kind === 'damage') {
    const { multiplier, damageType } = skill.effect;
    for (let hit = 0; hit < (skill.effect.hits ?? 1) && living(enemies).length > 0; hit += 1) {
      const targets = skill.targeting.selection === 'all' ? living(enemies) : [randomLiving(enemies, random)];
      for (const target of targets) {
        const hitContext: WeaponHitContext = {
          targetHealthRatio: target.health / target.maxHealth,
          multiplier: skillContext.multiplier, damageDealt: 0,
          healActor: skillContext.healActor,
        };
        for (const { model, rank } of classifiedBuffs) model.onWeaponHitBefore?.(hitContext, rank);
        hitContext.damageDealt = useDamage(actor, target, skill.name, multiplier * hitContext.multiplier,
          damageType, at, random, actions,
          { criticalChanceBonus: skillContext.criticalChanceBonus,
            mitigationIgnore: skillContext.mitigationIgnore });
        skillContext.totalDamage += hitContext.damageDealt;
        for (const { model, rank } of classifiedBuffs) model.onWeaponHitAfter?.(hitContext, rank);
        lastTarget = target;
      }
    }
    if (!lastTarget) return;
    for (const tag of skill.upgradeTags) {
      const useCount = countTaggedUse(buffs, tag);
      for (const { model, rank } of buffs.activeBuffs) {
        if (model.requiredSkillTag !== tag) continue;
        model.onDamageSkill?.({
          useCount,
          damageFollowUp: (followUpMultiplier, label) => {
            const followUpTarget = lastTarget?.health ? lastTarget :
              living(enemies).length > 0 ? randomLiving(enemies, random) : undefined;
            if (followUpTarget) useDamage(actor, followUpTarget, label, followUpMultiplier,
              damageType, at, random, actions, { actionActorId: `buff-${model.id}` });
          },
        }, rank);
      }
    }
  } else if (skill.effect.kind === 'heal') {
    const target = weakestLiving(squad);
    const amount = Math.max(1, Math.round(actor.magic * skill.effect.magicMultiplier * skillContext.multiplier));
    recordHeal(actor.id, target, amount, skill.name, at, actions);
    for (const tag of skill.upgradeTags) {
      countTaggedUse(buffs, tag);
      for (const { model, rank } of buffs.activeBuffs) {
        if (model.requiredSkillTag !== tag) continue;
        model.onHealSkill?.({
          healOtherAlly: (fraction, label) => {
            const other = living(squad)
              .filter((member) => member.id !== target.id && member.health < member.maxHealth)
              .sort((a, b) => a.health / a.maxHealth - b.health / b.maxHealth)[0];
            if (other) recordHeal(`buff-${model.id}`, other,
              Math.max(1, Math.round(amount * fraction)), label, at, actions);
          },
        }, rank);
      }
    }
  } else {
    actor.tauntUntil = at + TAUNT_DURATION_MS;
    actor.tauntOrder = order;
    actions.push({ at: Math.round(at), actorId: actor.id, targetId: actor.id,
      label: skill.name, effect: 'taunt', amount: 0, targetHealthAfter: actor.health });
  }
  for (const { model, rank } of classifiedBuffs) {
    const count = counts.get(model.requiredClassification!)!;
    skillContext.useCount = count.useCount;
    skillContext.actorUseCount = count.actorUseCount;
    model.onWeaponSkillEnd?.(skillContext, rank);
  }
}

function useDamage(
  actor: Fighter, target: Fighter, label: string, multiplier: number,
  damageType: 'physical' | 'magic', at: number, random: RandomSource,
  actions: AutoCombatAction[], options: {
    actionActorId?: string; criticalChanceBonus?: number; mitigationIgnore?: number; buffs?: BuffRuntime
  } = {}
): number {
  const power = damageType === 'physical' ? actor.attack : actor.magic;
  const mitigation = damageType === 'physical' ? target.defense : target.resistance;
  const critical = random.next() < Math.min(1, actor.criticalChance + (options.criticalChanceBonus ?? 0));
  const blocked = damageType === 'physical' && random.next() < target.blockChance;
  const variance = 0.9 + random.next() * 0.2;
  const raw = Math.max(1, Math.round((power * multiplier * variance -
    mitigation * (1 - (options.mitigationIgnore ?? 0)) * 0.5) * (critical ? actor.criticalDamage : 1)));
  let amount = blocked ? Math.max(1, Math.round(raw * 0.5)) : raw;
  if (target.side === 'squad' && amount >= target.health && options.buffs && !options.buffs.deathDefianceUsed) {
    const defiance = options.buffs.activeBuffs.find(({ model }) => model.id === 'death-defiance');
    const savedHealth = defiance?.model.onFatalHit?.(defiance.rank);
    if (savedHealth) {
      options.buffs.deathDefianceUsed = true;
      amount = Math.max(0, target.health - Math.min(target.maxHealth, savedHealth));
    }
  }
  const dealt = Math.min(amount, target.health);
  recordDamage(options.actionActorId ?? actor.id, target, amount, label, at, actions, critical, blocked);
  return dealt;
}

function countTaggedUse(buffs: BuffRuntime, tag: SkillUpgradeTag): number {
  const count = (buffs.taggedSkillUses[tag] ?? 0) + 1;
  buffs.taggedSkillUses[tag] = count;
  return count;
}

function recordDamage(
  actorId: string, target: Fighter, amount: number, label: string, at: number,
  actions: AutoCombatAction[], critical = false, blocked = false
): void {
  target.health = Math.max(0, target.health - amount);
  actions.push({ at: Math.round(at), actorId, targetId: target.id, label,
    effect: 'damage', amount, targetHealthAfter: target.health, critical, blocked });
}

function recordHeal(
  actorId: string, target: Fighter, amount: number, label: string, at: number,
  actions: AutoCombatAction[]
): void {
  const restored = Math.min(amount, target.maxHealth - target.health);
  target.health += restored;
  actions.push({ at: Math.round(at), actorId, targetId: target.id, label,
    effect: 'heal', amount: restored, targetHealthAfter: target.health });
}

function toUnit(fighter: Fighter): AutoCombatUnit {
  const { id, name, side, health, maxHealth, attack, defense, magic,
    resistance, speed, criticalChance, criticalDamage, blockChance } = fighter;
  return { id, name, side, ...(fighter.modelId ? { modelId: fighter.modelId } : {}),
    ...(fighter.visualEquipment ? { visualEquipment: fighter.visualEquipment } : {}),
    health, maxHealth, attack, defense, magic,
    resistance, speed, criticalChance, criticalDamage, blockChance };
}

function interval(speed: number): number {
  return ACTION_INTERVAL_AT_SPEED_TEN_MS * 10 / Math.max(1, speed);
}

function living(units: Fighter[]): Fighter[] {
  return units.filter((unit) => unit.health > 0);
}

function randomLiving(units: Fighter[], random: RandomSource): Fighter {
  const candidates = living(units);
  if (candidates.length === 0) throw new Error('No living target.');
  return candidates[Math.floor(random.next() * candidates.length)]!;
}

function weakestLiving(units: Fighter[]): Fighter {
  return living(units).reduce((weakest, unit) =>
    unit.health / unit.maxHealth < weakest.health / weakest.maxHealth ? unit : weakest
  );
}
