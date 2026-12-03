import type { CombatantDefinition } from '../combat/types.js';
import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import type { EquipmentStatBonuses } from '../equipment/types.js';
import { createSeededRandom, type RandomSource } from '../random.js';
import { prototypeSkillRegistry } from '../skills/registry.js';
import type { SkillModel } from '../skills/skill-model.js';
import { getPracticeFight, practiceBaseStats, practiceMemberNames } from './content.js';
import { activePracticeBuffs } from './buff-models.js';
import type {
  PracticeAction,
  PracticeBuffRanks,
  PracticeFight,
  PracticeLoadout,
  PracticeUnit,
} from '../../shared/practice.js';
import { PRACTICE_MAIN_HANDS, PRACTICE_SECONDARY_HANDS } from '../../shared/practice.js';

export const PRACTICE_FIGHT_LIMIT_MS = 180_000;
const TAUNT_DURATION_MS = 3_000;
const ACTION_INTERVAL_AT_SPEED_TEN_MS = 1_500;

interface Fighter extends PracticeUnit {
  nextAt: number;
  tauntUntil: number;
  tauntOrder: number;
  mainSkill?: SkillModel;
  secondarySkill?: SkillModel;
  basicAttackType: 'physical' | 'magic';
}

export function validatePracticeLoadout(value: unknown): PracticeLoadout[] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new Error('Choose a loadout for all three squad members.');
  }
  const expected = new Set(Object.keys(practiceMemberNames));
  const seen = new Set<string>();
  return value.map((raw) => {
    if (!raw || typeof raw !== 'object') throw new Error('Invalid practice loadout.');
    const entry = raw as Record<string, unknown>;
    if (typeof entry.memberId !== 'string' || !expected.has(entry.memberId) || seen.has(entry.memberId)) {
      throw new Error('Choose each squad member once.');
    }
    seen.add(entry.memberId);
    const mainHand = entry.mainHand;
    const secondary = entry.secondary;
    if (mainHand !== null && (typeof mainHand !== 'string' || !(PRACTICE_MAIN_HANDS as readonly string[]).includes(mainHand))) {
      throw new Error('Choose a practice main-hand weapon or leave it empty.');
    }
    if (secondary !== null && (typeof secondary !== 'string' || !(PRACTICE_SECONDARY_HANDS as readonly string[]).includes(secondary))) {
      throw new Error('Choose a practice secondary item or leave it empty.');
    }
    if (mainHand === 'wooden-longsword' && secondary !== null) {
      throw new Error('A longsword needs both hands.');
    }
    return {
      memberId: entry.memberId as PracticeLoadout['memberId'],
      mainHand: mainHand as PracticeLoadout['mainHand'],
      secondary: secondary as PracticeLoadout['secondary'],
    };
  });
}

export function resolvePracticeFight(
  number: number,
  loadout: PracticeLoadout[],
  buffs: PracticeBuffRanks,
  startingHealth: Record<string, number> | undefined,
  seed: number
): PracticeFight {
  const definition = getPracticeFight(number);
  const random = createSeededRandom(seed);
  const activeBuffs = activePracticeBuffs(buffs);
  const squad = loadout.map((entry) => createSquadFighter(entry, buffs, startingHealth));
  const enemies = definition.enemies.map(createEnemyFighter);
  const initialUnits = [...squad, ...enemies].map(toUnit);
  const actions: PracticeAction[] = [];
  let squadActions = 0;
  let tauntOrder = 0;
  let duration = 0;

  while (living(squad).length > 0 && living(enemies).length > 0) {
    const next = [...living(squad), ...living(enemies)].sort((a, b) =>
      a.nextAt - b.nextAt || (a.side === 'squad' ? -1 : 1) - (b.side === 'squad' ? -1 : 1)
    )[0]!;
    if (next.nextAt > PRACTICE_FIGHT_LIMIT_MS) {
      duration = PRACTICE_FIGHT_LIMIT_MS;
      break;
    }
    duration = next.nextAt;
    if (next.side === 'enemy') {
      const taunter = living(squad)
        .filter((member) => member.tauntUntil > duration)
        .sort((a, b) => b.tauntOrder - a.tauntOrder)[0];
      useDamage(next, taunter ?? randomLiving(squad, random), 'Attack', 1, next.basicAttackType, duration, random, actions);
      if (next.health > 0) for (const { model, rank } of activeBuffs) {
        model.onAllyHit?.({
          at: duration,
          damageAttacker: (amount, label) => recordDamage(`buff-${model.id}`, next, amount, label, duration, actions),
        }, rank);
      }
    } else {
      useMain(next, enemies, squad, duration, random, actions);
      if (living(enemies).length > 0 && next.secondarySkill) {
        useSkill(next, next.secondarySkill, enemies, squad, duration, random, actions, ++tauntOrder);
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
    next.nextAt += interval(next.speed);
  }

  return {
    number,
    name: definition.name,
    result: living(enemies).length === 0 ? 'victory' : living(squad).length === 0 ? 'defeat' : 'timeout',
    duration: Math.round(duration),
    units: initialUnits,
    actions,
    squadHealth: Object.fromEntries(squad.map((member) => [member.id, member.health])),
  };
}

function createSquadFighter(
  loadout: PracticeLoadout,
  buffs: PracticeBuffRanks,
  startingHealth: Record<string, number> | undefined
): Fighter {
  const name = practiceMemberNames[loadout.memberId];
  if (!name) throw new Error('Unknown squad member.');
  const base: PracticeUnit = {
    id: loadout.memberId, name, side: 'squad', health: practiceBaseStats.maxHealth,
    ...practiceBaseStats,
  };
  const main = loadout.mainHand ? prototypeEquipmentRegistry.get(loadout.mainHand) : undefined;
  const secondary = loadout.secondary ? prototypeEquipmentRegistry.get(loadout.secondary) : undefined;
  applyBonuses(base, main?.bonuses);
  applyBonuses(base, secondary?.bonuses);
  for (const { model, rank } of activePracticeBuffs(buffs)) model.applyStats?.(base, rank);
  base.health = Math.min(base.maxHealth, startingHealth?.[base.id] ?? base.maxHealth);
  return {
    ...base,
    nextAt: interval(base.speed), tauntUntil: 0, tauntOrder: 0,
    basicAttackType: 'physical',
    ...(main?.skillIds[0] ? { mainSkill: prototypeSkillRegistry.get(main.skillIds[0]) } : {}),
    ...(secondary?.skillIds[0] ? { secondarySkill: prototypeSkillRegistry.get(secondary.skillIds[0]) } : {}),
  };
}

function createEnemyFighter(source: CombatantDefinition): Fighter {
  const unit: PracticeUnit = {
    id: source.id, name: source.name, side: 'enemy',
    health: source.maxHealth, maxHealth: source.maxHealth,
    attack: source.attack, defense: source.defense, magic: source.magic,
    resistance: source.resistance, speed: source.speed,
    criticalChance: source.criticalChance, criticalDamage: source.criticalDamage,
    blockChance: source.blockChance ?? 0,
  };
  return {
    ...unit, nextAt: interval(unit.speed), tauntUntil: 0, tauntOrder: 0,
    basicAttackType: source.basicAttackType,
  };
}

function applyBonuses(unit: PracticeUnit, bonuses: EquipmentStatBonuses | undefined): void {
  if (!bonuses) return;
  for (const [key, value] of Object.entries(bonuses)) {
    if (value === undefined) continue;
    const stat = key as keyof EquipmentStatBonuses;
    if (stat in unit) {
      (unit as unknown as Record<string, number>)[stat] += value;
    }
  }
}

function useMain(
  actor: Fighter, enemies: Fighter[], squad: Fighter[], at: number,
  random: RandomSource, actions: PracticeAction[]
): void {
  if (actor.mainSkill) {
    useSkill(actor, actor.mainSkill, enemies, squad, at, random, actions, 0);
  } else {
    useDamage(actor, randomLiving(enemies, random), 'Punch', 1, 'physical', at, random, actions);
  }
}

function useSkill(
  actor: Fighter, skill: SkillModel, enemies: Fighter[], squad: Fighter[], at: number,
  random: RandomSource, actions: PracticeAction[], order: number
): void {
  if (skill.effect.kind === 'damage') {
    useDamage(actor, randomLiving(enemies, random), skill.name, skill.effect.multiplier,
      skill.effect.damageType, at, random, actions);
  } else if (skill.effect.kind === 'heal') {
    recordHeal(actor.id, weakestLiving(squad), Math.max(1, Math.round(actor.magic * skill.effect.magicMultiplier)),
      skill.name, at, actions);
  } else {
    actor.tauntUntil = at + TAUNT_DURATION_MS;
    actor.tauntOrder = order;
    actions.push({ at: Math.round(at), actorId: actor.id, targetId: actor.id,
      label: skill.name, effect: 'taunt', amount: 0, targetHealthAfter: actor.health });
  }
}

function useDamage(
  actor: Fighter, target: Fighter, label: string, multiplier: number,
  damageType: 'physical' | 'magic', at: number, random: RandomSource,
  actions: PracticeAction[]
): void {
  const power = damageType === 'physical' ? actor.attack : actor.magic;
  const mitigation = damageType === 'physical' ? target.defense : target.resistance;
  const critical = random.next() < actor.criticalChance;
  const blocked = damageType === 'physical' && random.next() < target.blockChance;
  const variance = 0.9 + random.next() * 0.2;
  const raw = Math.max(1, Math.round((power * multiplier * variance - mitigation * 0.5) * (critical ? actor.criticalDamage : 1)));
  const amount = blocked ? Math.max(1, Math.round(raw * 0.5)) : raw;
  recordDamage(actor.id, target, amount, label, at, actions, critical, blocked);
}

function recordDamage(
  actorId: string, target: Fighter, amount: number, label: string, at: number,
  actions: PracticeAction[], critical = false, blocked = false
): void {
  target.health = Math.max(0, target.health - amount);
  actions.push({ at: Math.round(at), actorId, targetId: target.id, label,
    effect: 'damage', amount, targetHealthAfter: target.health, critical, blocked });
}

function recordHeal(
  actorId: string, target: Fighter, amount: number, label: string, at: number,
  actions: PracticeAction[]
): void {
  const restored = Math.min(amount, target.maxHealth - target.health);
  target.health += restored;
  actions.push({ at: Math.round(at), actorId, targetId: target.id, label,
    effect: 'heal', amount: restored, targetHealthAfter: target.health });
}

function toUnit(fighter: Fighter): PracticeUnit {
  const { id, name, side, health, maxHealth, attack, defense, magic,
    resistance, speed, criticalChance, criticalDamage, blockChance } = fighter;
  return { id, name, side, health, maxHealth, attack, defense, magic,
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
