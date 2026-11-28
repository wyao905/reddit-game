import { createSeededRandom, deriveSeed } from '../random.js';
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
    turnOrder: ordered,
    squad,
    enemies,
    result: 'active',
    recentActions: [],
  };

  advanceToPlayerTurn(state);
  return state;
}

export function applyBasicAttack(
  current: TurnCombatState,
  action: BasicAttackAction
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
  const target = state.enemies.find((enemy) => enemy.id === action.targetId);
  if (!actor || actor.health <= 0) throw new Error('The acting member is downed.');
  if (!target || target.health <= 0) throw new Error('Choose a living enemy.');

  state.recentActions = [];
  attack(state, actor, target);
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
      state.currentActorId = actor.id;
      return;
    }

    attack(state, actor, chooseEnemyTarget(state.squad));
    state.turnIndex += 1;
  }
}

function chooseEnemyTarget(squad: CombatantState[]): CombatantState {
  const living = squad.filter((member) => member.health > 0);
  const target = living.reduce<CombatantState | undefined>((lowest, member) => {
    if (!lowest) return member;
    return member.health / member.maxHealth < lowest.health / lowest.maxHealth
      ? member
      : lowest;
  }, undefined);
  if (!target) throw new Error('No living squad target remains.');
  return target;
}

function attack(
  state: TurnCombatState,
  actor: CombatantState,
  target: CombatantState
): void {
  const random = createSeededRandom(
    deriveSeed(state.secretSeed, `action-${state.actionCount}`)
  );
  const damageType = actor.basicAttackType;
  const power = damageType === 'physical' ? actor.attack : actor.magic;
  const mitigation =
    damageType === 'physical' ? target.defense : target.resistance;
  const variance = DAMAGE_VARIANCE_MIN + random.next() * DAMAGE_VARIANCE_RANGE;
  const critical = random.next() < actor.criticalChance;
  const rawDamage = power * variance - mitigation * 0.5;
  const amount = Math.max(
    1,
    Math.round(rawDamage * (critical ? actor.criticalDamage : 1))
  );
  target.health = Math.max(0, target.health - amount);
  state.actionCount += 1;
  state.recentActions.push({
    round: state.round,
    actorId: actor.id,
    action: 'Attack',
    targetIds: [target.id],
    effect: 'damage',
    amount,
    damageType,
    critical,
    targetHealthAfter: target.health,
    message: `${actor.name} attacks ${target.name} for ${amount} ${damageType} damage${critical ? ' (critical)' : ''}.`,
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
  return {
    ...state,
    turnOrder: [...state.turnOrder],
    squad: state.squad.map((member) => ({ ...member })),
    enemies: state.enemies.map((enemy) => ({ ...enemy })),
    recentActions: state.recentActions.map((entry) => ({
      ...entry,
      targetIds: [...entry.targetIds],
    })),
  };
}
