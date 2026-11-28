import { createSeededRandom, deriveSeed } from '../random.js';
import type { SkillModel } from '../skills/skill-model.js';
import type { SkillRegistry } from '../skills/registry.js';
import type {
  CombatLogEntry,
  CombatantDefinition,
  CombatantState,
  EncounterDefinition,
} from './types.js';

const DAMAGE_VARIANCE_MIN = 0.9;
const DAMAGE_VARIANCE_RANGE = 0.2;

export type TurnCombatResult = 'active' | 'victory' | 'defeat';

export interface TurnCombatState {
  encounterId: string;
  encounterName: string;
  secretSeed: number;
  version: number;
  round: number;
  turnIndex: number;
  actionCount: number;
  skillAvailableRounds: Record<string, Record<string, number>>;
  turnOrder: string[];
  squad: CombatantState[];
  enemies: CombatantState[];
  currentActorId?: string;
  result: TurnCombatResult;
  recentActions: CombatLogEntry[];
}

export interface BasicAttackAction {
  kind: 'basic-attack';
  actorId: string;
  targetId: string;
  version: number;
}

export interface SkillAction {
  kind: 'skill';
  actorId: string;
  skillId: string;
  targetId: string;
  version: number;
}

export type PlayerCombatAction = BasicAttackAction | SkillAction;

export function createTurnCombat(
  encounter: EncounterDefinition,
  secretSeed: number
): TurnCombatState {
  if (encounter.squad.length === 0 || encounter.enemies.length === 0) {
    throw new Error('Combat requires at least one squad member and enemy.');
  }

  const squad = encounter.squad.map((definition) =>
    createState(definition, encounter.startingHealth)
  );
  const enemies = encounter.enemies.map((definition) =>
    createState(definition, encounter.startingHealth)
  );
  const ordered = [...squad, ...enemies]
    .map((combatant, lineupIndex) => ({ combatant, lineupIndex }))
    .sort((left, right) => {
      const speedDifference = right.combatant.speed - left.combatant.speed;
      if (speedDifference !== 0) return speedDifference;
      if (left.combatant.side !== right.combatant.side) {
        return left.combatant.side === 'squad' ? -1 : 1;
      }
      return left.lineupIndex - right.lineupIndex;
    })
    .map(({ combatant }) => combatant.id);

  const state: TurnCombatState = {
    encounterId: encounter.id,
    encounterName: encounter.name,
    secretSeed,
    version: 0,
    round: 1,
    turnIndex: 0,
    actionCount: 0,
    skillAvailableRounds: Object.fromEntries(
      squad.map((member) => [member.id, {}])
    ),
    turnOrder: ordered,
    squad,
    enemies,
    result: 'active',
    recentActions: [],
  };

  advanceToPlayerTurn(state);
  return state;
}

export function applyCombatAction(
  current: TurnCombatState,
  action: PlayerCombatAction,
  skillRegistry: SkillRegistry
): TurnCombatState {
  if (current.result !== 'active') throw new Error('Combat has already ended.');
  if (action.version !== current.version) {
    throw new Error('Combat has already advanced. Refresh and try again.');
  }
  if (action.actorId !== current.currentActorId) {
    throw new Error('It is not that squad member\'s turn.');
  }

  const state = cloneState(current);
  const actor = state.squad.find((member) => member.id === action.actorId);
  if (!actor || actor.health <= 0) throw new Error('The acting member is downed.');

  state.recentActions = [];
  if (action.kind === 'basic-attack') {
    const target = state.enemies.find((enemy) => enemy.id === action.targetId);
    if (!target || target.health <= 0) throw new Error('Choose a living enemy.');
    dealDamage(
      state,
      actor,
      target,
      'Attack',
      1,
      actor.basicAttackType
    );
  } else {
    useSkill(state, actor, action, skillRegistry);
  }
  state.turnIndex += 1;
  state.version += 1;
  advanceToPlayerTurn(state);
  return state;
}

function advanceToPlayerTurn(state: TurnCombatState): void {
  delete state.currentActorId;

  while (state.result === 'active') {
    updateResult(state);
    if (state.result !== 'active') return;

    if (state.turnIndex >= state.turnOrder.length) {
      state.round += 1;
      state.turnIndex = 0;
    }

    const actor = findCombatant(state, state.turnOrder[state.turnIndex]);
    if (!actor || actor.health <= 0) {
      state.turnIndex += 1;
      continue;
    }

    if (actor.side === 'squad') {
      actor.taunting = false;
      state.currentActorId = actor.id;
      return;
    }

    dealDamage(
      state,
      actor,
      chooseEnemyTarget(state.squad),
      'Attack',
      1,
      actor.basicAttackType
    );
    state.turnIndex += 1;
  }
}

function chooseEnemyTarget(squad: CombatantState[]): CombatantState {
  const living = squad.filter((member) => member.health > 0);
  const taunting = living.find((member) => member.taunting);
  if (taunting) return taunting;
  const target = living.reduce<CombatantState | undefined>((lowest, member) => {
    if (!lowest) return member;
    return member.health / member.maxHealth < lowest.health / lowest.maxHealth
      ? member
      : lowest;
  }, undefined);
  if (!target) throw new Error('No living squad target remains.');
  return target;
}

function dealDamage(
  state: TurnCombatState,
  actor: CombatantState,
  target: CombatantState,
  actionName: string,
  multiplier: number,
  damageType: 'physical' | 'magic'
): void {
  const random = createSeededRandom(
    deriveSeed(state.secretSeed, `action-${state.actionCount}`)
  );
  const power = damageType === 'physical' ? actor.attack : actor.magic;
  const mitigation =
    damageType === 'physical' ? target.defense : target.resistance;
  const variance = DAMAGE_VARIANCE_MIN + random.next() * DAMAGE_VARIANCE_RANGE;
  const critical = random.next() < actor.criticalChance;
  const rawDamage = power * multiplier * variance - mitigation * 0.5;
  const blocked =
    damageType === 'physical' && random.next() < (target.blockChance ?? 0);
  const unblockedAmount = Math.max(
    1,
    Math.round(rawDamage * (critical ? actor.criticalDamage : 1))
  );
  const amount = blocked ? Math.max(1, Math.round(unblockedAmount * 0.5)) : unblockedAmount;
  target.health = Math.max(0, target.health - amount);
  if (target.health === 0) target.taunting = false;
  state.actionCount += 1;
  state.recentActions.push({
    round: state.round,
    actorId: actor.id,
    action: actionName,
    targetIds: [target.id],
    effect: 'damage',
    amount,
    damageType,
    critical,
    blocked,
    targetHealthAfter: target.health,
    message: `${actor.name} uses ${actionName} on ${target.name} for ${amount} ${damageType} damage${critical ? ' (critical)' : ''}${blocked ? ' (blocked)' : ''}.`,
  });
}

function useSkill(
  state: TurnCombatState,
  actor: CombatantState,
  action: SkillAction,
  skillRegistry: SkillRegistry
): void {
  if (!actor.availableSkillIds?.includes(action.skillId)) {
    throw new Error(`${actor.name} does not have that skill equipped.`);
  }

  const skill = skillRegistry.get(action.skillId);
  const availableRound =
    state.skillAvailableRounds[actor.id]?.[skill.id] ?? 0;
  if (state.round < availableRound) {
    throw new Error(`${skill.name} is still on cooldown.`);
  }

  const target = resolveSkillTarget(state, actor, action.targetId, skill);
  if (skill.effect.kind === 'damage') {
    dealDamage(
      state,
      actor,
      target,
      skill.name,
      skill.effect.multiplier,
      skill.effect.damageType
    );
  } else if (skill.effect.kind === 'heal') {
    heal(state, actor, target, skill);
  } else {
    applyTaunt(state, actor, skill);
  }

  const actorCooldowns = state.skillAvailableRounds[actor.id] ?? {};
  actorCooldowns[skill.id] = state.round + skill.cooldownRounds;
  state.skillAvailableRounds[actor.id] = actorCooldowns;
}

function resolveSkillTarget(
  state: TurnCombatState,
  actor: CombatantState,
  targetId: string,
  skill: SkillModel
): CombatantState {
  if (skill.targeting.selection !== 'single') {
    throw new Error('This combat slice only supports single-target skills.');
  }

  const candidates =
    skill.targeting.side === 'enemy'
      ? state.enemies
      : skill.targeting.side === 'ally'
        ? state.squad
        : [actor];
  const target = candidates.find((candidate) => candidate.id === targetId);
  if (!target) throw new Error(`Choose a valid target for ${skill.name}.`);
  if (!skill.targeting.canTargetSelf && target.id === actor.id) {
    throw new Error(`${skill.name} cannot target its user.`);
  }
  if (skill.targeting.livingOnly && target.health <= 0) {
    throw new Error(`${skill.name} requires a living target.`);
  }
  return target;
}

function heal(
  state: TurnCombatState,
  actor: CombatantState,
  target: CombatantState,
  skill: SkillModel
): void {
  if (skill.effect.kind !== 'heal') throw new Error('Expected a healing skill.');
  const healing = Math.max(
    1,
    Math.round(actor.magic * skill.effect.magicMultiplier)
  );
  const amount = Math.min(healing, target.maxHealth - target.health);
  target.health += amount;
  state.actionCount += 1;
  state.recentActions.push({
    round: state.round,
    actorId: actor.id,
    action: skill.name,
    targetIds: [target.id],
    effect: 'heal',
    amount,
    targetHealthAfter: target.health,
    message: `${actor.name} uses ${skill.name}, restoring ${amount} health to ${target.name}.`,
  });
}

function applyTaunt(
  state: TurnCombatState,
  actor: CombatantState,
  skill: SkillModel
): void {
  actor.taunting = true;
  state.actionCount += 1;
  state.recentActions.push({
    round: state.round,
    actorId: actor.id,
    action: skill.name,
    targetIds: [actor.id],
    effect: 'status',
    targetHealthAfter: actor.health,
    message: `${actor.name} uses ${skill.name} and draws enemy attention.`,
  });
}

function updateResult(state: TurnCombatState): void {
  if (!state.enemies.some((enemy) => enemy.health > 0)) {
    state.result = 'victory';
  } else if (!state.squad.some((member) => member.health > 0)) {
    state.result = 'defeat';
  }
}

function findCombatant(
  state: TurnCombatState,
  id: string | undefined
): CombatantState | undefined {
  return [...state.squad, ...state.enemies].find((unit) => unit.id === id);
}

function createState(
  definition: CombatantDefinition,
  startingHealth: Record<string, number> | undefined
): CombatantState {
  return {
    ...definition,
    health: startingHealth?.[definition.id] ?? definition.maxHealth,
    taunting: false,
  };
}

function cloneState(state: TurnCombatState): TurnCombatState {
  const cooldowns = state.skillAvailableRounds ?? {};
  return {
    ...state,
    turnOrder: [...state.turnOrder],
    skillAvailableRounds: Object.fromEntries(
      Object.entries(cooldowns).map(([actorId, actorCooldowns]) => [
        actorId,
        { ...actorCooldowns },
      ])
    ),
    squad: state.squad.map((member) => ({
      ...member,
      ...(member.availableSkillIds
        ? { availableSkillIds: [...member.availableSkillIds] }
        : {}),
    })),
    enemies: state.enemies.map((enemy) => ({
      ...enemy,
      ...(enemy.availableSkillIds
        ? { availableSkillIds: [...enemy.availableSkillIds] }
        : {}),
    })),
    recentActions: state.recentActions.map((entry) => ({
      ...entry,
      targetIds: [...entry.targetIds],
    })),
  };
}
