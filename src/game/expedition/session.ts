import { prototypeCombatEncounterRegistry } from '../combat/encounters/registry.js';
import { prototypeEnemyRegistry } from '../combat/enemies/registry.js';
import { prototypeSquad } from '../combat/fixtures.js';
import {
  applyCombatAction,
  createTurnCombat,
  type PlayerCombatAction,
  type TurnCombatState,
} from '../combat/turn-engine.js';
import type { CombatantDefinition, CombatantState } from '../combat/types.js';
import { equipSquad, type EquippedCombatant } from '../equipment/loadout.js';
import { prototypeLoadouts } from '../equipment/prototype-loadouts.js';
import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import type { EquipmentLoadout } from '../equipment/types.js';
import { migrateEquipmentDefinitionId } from '../equipment/profile.js';
import { createSeededRandom, deriveSeed } from '../random.js';
import type { RewardBundle } from '../rewards/types.js';
import type { PendingEquipmentReward } from '../rewards/pending-equipment.js';
import type { PlayableArea } from '../world/areas.js';
import { prototypeSkillRegistry } from '../skills/registry.js';
import { materializeCombatEncounter } from './combat-materializer.js';
import {
  applyEventEffects,
  type EventEffectState,
} from './events/effects.js';
import type { EventModel } from './events/event-model.js';
import type { EventRegistry } from './events/registry.js';
import {
  prototypeAreaLevels,
  prototypePlanConfig,
  prototypeExpeditionRewards,
} from './prototype-content.js';
import { generateExpeditionPlan } from './planner.js';
import type {
  ExpeditionPlan,
  PlannedCombatEncounter,
  PlannedEncounter,
} from './types.js';

export type ExpeditionStatus = 'active' | 'success' | 'failure';
export type ExpeditionPhase = 'encounter' | 'summary' | 'complete';
export type ExpeditionAction = string | PlayerCombatAction;
export const EXPEDITION_SESSION_SCHEMA_VERSION = 5;

const legacyBaseStats: Record<string, Partial<CombatantDefinition>> = {
  mara: { maxHealth: 56, attack: 10, defense: 9, magic: 3, resistance: 7, speed: 12,
    criticalChance: 0.05, criticalDamage: 1.5 },
  oren: { maxHealth: 38, attack: 16, defense: 3, magic: 2, resistance: 3, speed: 14,
    criticalChance: 0.2, criticalDamage: 1.75 },
  tavi: { maxHealth: 42, attack: 6, defense: 4, magic: 12, resistance: 8, speed: 10,
    criticalChance: 0.05, criticalDamage: 1.5 },
};

export type ActiveEncounter =
  | {
      kind: 'combat';
      planned: PlannedCombatEncounter;
      state: TurnCombatState;
    }
  | {
      kind: 'event';
      modelId: string;
      seed: number;
    };

export interface EncounterSummary {
  title: string;
  description: string;
  details: string[];
}

export interface ExpeditionSession {
  schemaVersion: number;
  baseStatsVersion: 'legacy' | 'equal';
  seed: number;
  area?: PlayableArea;
  seenEventIds: string[];
  plan: ExpeditionPlan;
  currentIndex: number;
  phase: ExpeditionPhase;
  status: ExpeditionStatus;
  squadHealth: Record<string, number>;
  loadouts: Record<string, EquipmentLoadout>;
  bonusCrowns: number;
  rareRewards: string[];
  rewardsGranted: boolean;
  resultsAcknowledged: boolean;
  pendingEquipmentRewards: PendingEquipmentReward[];
  activeEncounter: ActiveEncounter | undefined;
  summary?: EncounterSummary;
}

export interface ExpeditionRewards {
  crowns: number;
  rare: string[];
}

export function createPrototypeExpeditionSession(
  seed: number,
  eventRegistry: EventRegistry,
  equipmentLoadouts: Record<string, EquipmentLoadout> = prototypeLoadouts,
  area?: PlayableArea
): ExpeditionSession {
  const loadouts = cloneLoadouts(equipmentLoadouts);
  const equippedSquad = equipSquad(
    prototypeSquad,
    loadouts,
    prototypeEquipmentRegistry
  );
  const session: ExpeditionSession = {
    schemaVersion: EXPEDITION_SESSION_SCHEMA_VERSION,
    baseStatsVersion: 'equal',
    seed,
    ...(area ? { area: cloneArea(area) } : {}),
    seenEventIds: [],
    plan: generateExpeditionPlan(
      seed,
      area?.levelRange ?? prototypeAreaLevels,
      area?.planConfig ?? prototypePlanConfig
    ),
    currentIndex: 0,
    phase: 'encounter',
    status: 'active',
    squadHealth: Object.fromEntries(
      equippedSquad.map((member) => [member.id, member.maxHealth])
    ),
    loadouts,
    bonusCrowns: 0,
    rareRewards: [],
    rewardsGranted: false,
    resultsAcknowledged: false,
    pendingEquipmentRewards: [],
    activeEncounter: undefined,
  };

  return enterCurrentEncounter(session, eventRegistry);
}

export function migrateExpeditionSession(value: unknown): ExpeditionSession {
  if (!value || typeof value !== 'object') {
    throw new Error('Expedition session is invalid.');
  }
  const stored = value as ExpeditionSession & {
    schemaVersion?: number;
    bonusCrowns?: number;
    bonusSupplies?: number;
    loadouts: Record<string, EquipmentLoadout & { offHand?: string }>;
  };
  if (
    stored.schemaVersion !== undefined &&
    stored.schemaVersion !== 1 &&
    stored.schemaVersion !== 2 &&
    stored.schemaVersion !== 3 &&
    stored.schemaVersion !== 4 &&
    stored.schemaVersion !== EXPEDITION_SESSION_SCHEMA_VERSION
  ) {
    throw new Error('Unsupported expedition session version.');
  }
  if (stored.schemaVersion === EXPEDITION_SESSION_SCHEMA_VERSION &&
    stored.baseStatsVersion !== 'equal' && stored.baseStatsVersion !== 'legacy') {
    throw new Error('Expedition squad stats version is invalid.');
  }
  const { bonusSupplies: legacyBonusCrowns, ...current } = stored;
  return {
    ...current,
    schemaVersion: EXPEDITION_SESSION_SCHEMA_VERSION,
    baseStatsVersion: stored.schemaVersion === EXPEDITION_SESSION_SCHEMA_VERSION
      ? stored.baseStatsVersion
      : 'legacy',
    seenEventIds: [...(stored.seenEventIds ?? [])],
    bonusCrowns: stored.bonusCrowns ?? legacyBonusCrowns ?? 0,
    resultsAcknowledged: stored.resultsAcknowledged ?? false,
    pendingEquipmentRewards: (stored.pendingEquipmentRewards ?? []).map(
      (item) => ({ ...item })
    ),
    loadouts: Object.fromEntries(
      Object.entries(stored.loadouts).map(([memberId, loadout]) => {
        const { offHand: legacySecondary, ...current } = loadout;
        return [memberId, {
          ...Object.fromEntries(
            Object.entries(current).map(([slot, definitionId]) => [
              slot,
              migrateEquipmentDefinitionId(definitionId),
            ])
          ),
          ...(legacySecondary && current.secondary === undefined
            ? { secondary: migrateEquipmentDefinitionId(legacySecondary) }
            : {}),
        }];
      })
    ),
  };
}

export function getCurrentEncounter(
  session: ExpeditionSession
): PlannedEncounter | undefined {
  return session.plan.encounters[session.currentIndex];
}

export function acknowledgeExpeditionResults(
  current: ExpeditionSession
): ExpeditionSession {
  if (current.phase !== 'complete' || !current.rewardsGranted) {
    throw new Error('Expedition results are not ready to close.');
  }
  if (current.pendingEquipmentRewards.length > 0) {
    throw new Error('Resolve pending equipment rewards first.');
  }
  return { ...current, resultsAcknowledged: true };
}

export function getEquippedSquad(
  session: ExpeditionSession
): EquippedCombatant[] {
  const baseSquad = session.baseStatsVersion === 'legacy'
    ? prototypeSquad.map((member) => ({ ...member, ...legacyBaseStats[member.id] }))
    : prototypeSquad;
  return equipSquad(
    baseSquad,
    session.loadouts ?? prototypeLoadouts,
    prototypeEquipmentRegistry
  );
}

export function getActiveEventModel(
  session: ExpeditionSession,
  eventRegistry: EventRegistry
): EventModel | undefined {
  return session.activeEncounter?.kind === 'event'
    ? eventRegistry.get(session.activeEncounter.modelId)
    : undefined;
}

export function resolveExpeditionEncounter(
  current: ExpeditionSession,
  action: ExpeditionAction,
  eventRegistry: EventRegistry
): ExpeditionSession {
  assertEncounterPhase(current);
  const session = cloneSession(current);
  const active = session.activeEncounter;

  if (!active) throw new Error('The expedition has no active encounter.');

  if (active.kind === 'combat') {
    if (typeof action === 'string') {
      throw new Error('Choose a combat action and target.');
    }
    resolveCombatEncounter(session, action);
    return session;
  }

  if (typeof action !== 'string') {
    throw new Error('Choose an event option.');
  }
  resolveEventEncounter(session, active, action, eventRegistry);
  return session;
}

export function advanceExpedition(
  current: ExpeditionSession,
  eventRegistry: EventRegistry
): ExpeditionSession {
  if (current.phase !== 'summary') {
    throw new Error('The expedition can only advance from a summary.');
  }

  const session = cloneSession(current);
  delete session.summary;

  if (
    session.status !== 'active' ||
    session.currentIndex === session.plan.encounters.length - 1
  ) {
    if (session.status === 'active') session.status = 'success';
    session.phase = 'complete';
    return session;
  }

  session.currentIndex += 1;
  session.phase = 'encounter';
  return enterCurrentEncounter(session, eventRegistry);
}

export function getExpeditionRewards(
  session: ExpeditionSession
): ExpeditionRewards {
  if (session.phase !== 'complete') {
    throw new Error('Rewards are only available after an expedition ends.');
  }

  if (session.status === 'failure') {
    return { crowns: prototypeExpeditionRewards.failureCrowns, rare: [] };
  }

  return {
    crowns:
      prototypeExpeditionRewards.successCrowns + session.bonusCrowns,
    rare: [...session.rareRewards],
  };
}

export function getExpeditionRewardBundle(
  session: ExpeditionSession
): RewardBundle {
  const rewards = getExpeditionRewards(session);
  return {
    grants: [
      {
        type: 'resource',
        resourceId: 'crowns',
        amount: rewards.crowns,
      },
    ],
    rareDiscoveries: [...rewards.rare],
  };
}

function resolveCombatEncounter(
  session: ExpeditionSession,
  action: PlayerCombatAction
): void {
  const active = session.activeEncounter;
  if (active?.kind !== 'combat') throw new Error('Combat is not active.');
  active.state = applyCombatAction(
    active.state,
    action,
    prototypeSkillRegistry
  );
  session.squadHealth = Object.fromEntries(
    active.state.squad.map((member) => [member.id, member.health])
  );
  finishResolvedCombat(session);
}

function finishResolvedCombat(session: ExpeditionSession): void {
  const active = session.activeEncounter;
  if (active?.kind !== 'combat' || active.state.result === 'active') return;
  session.squadHealth = Object.fromEntries(
    active.state.squad.map((member) => [member.id, member.health])
  );

  const defeated = active.state.result === 'defeat';
  if (defeated) session.status = 'failure';
  session.summary = {
    title: defeated ? 'Expedition Defeated' : 'Encounter Cleared',
    description: defeated
      ? `${active.state.encounterName} overwhelmed the entire squad.`
      : `The squad defeated ${active.state.encounterName} in ${active.state.round} rounds.`,
    details: healthDetails(active.state.squad),
  };
  finishEncounter(session);
}

function resolveEventEncounter(
  session: ExpeditionSession,
  active: Extract<ActiveEncounter, { kind: 'event' }>,
  action: string,
  eventRegistry: EventRegistry
): void {
  const model = eventRegistry.get(active.modelId);
  const random = createSeededRandom(active.seed);
  const resolution = model.resolve(action, random);
  const effectState: EventEffectState = {
    squad: getEquippedSquad(session),
    squadHealth: session.squadHealth,
    bonusCrowns: session.bonusCrowns,
    rareRewards: session.rareRewards,
  };
  const effectDetails = applyEventEffects(resolution.effects, effectState);

  session.bonusCrowns = effectState.bonusCrowns;
  session.summary = {
    title: resolution.title,
    description: resolution.description,
    details: [...(resolution.details ?? []), ...effectDetails],
  };
  if (!hasLivingSquad(session)) session.status = 'failure';
  finishEncounter(session);
}

function enterCurrentEncounter(
  session: ExpeditionSession,
  eventRegistry: EventRegistry
): ExpeditionSession {
  const planned = getCurrentEncounter(session);
  if (!planned) throw new Error('The expedition has no current encounter.');

  if (planned.kind === 'combat') {
    session.activeEncounter = createActiveCombat(planned, session);
    finishResolvedCombat(session);
    return session;
  }

  if (planned.kind === 'event') {
    session.activeEncounter = createActiveEvent(
      planned.eventPool,
      planned.seed,
      eventRegistry,
      session
    );
    return session;
  }

  const finalRandom = createSeededRandom(deriveSeed(planned.seed, 'final-roll'));
  if (finalRandom.next() < planned.rareEventChance) {
    session.activeEncounter = createActiveEvent(
      planned.rareEventPool,
      deriveSeed(planned.seed, 'rare-event'),
      eventRegistry,
      session
    );
    return session;
  }

  session.activeEncounter = createActiveCombat(
    {
      kind: 'combat',
      position: planned.position,
      seed: deriveSeed(planned.seed, 'combat'),
      combatNumber: planned.combatNumber,
      level: planned.level,
      difficulty: planned.difficulty,
    },
    session
  );
  finishResolvedCombat(session);
  return session;
}

function createActiveCombat(
  planned: PlannedCombatEncounter,
  session: ExpeditionSession
): Extract<ActiveEncounter, { kind: 'combat' }> {
  const equippedSquad = getEquippedSquad(session);
  const encounter = materializeCombatEncounter(
    planned,
    equippedSquad,
    prototypeCombatEncounterRegistry,
    prototypeEnemyRegistry,
    session.area?.combatPool
  );
  encounter.startingHealth = { ...session.squadHealth };
  return {
    kind: 'combat',
    planned: { ...planned },
    state: createTurnCombat(
      encounter,
      deriveSeed(planned.seed, 'combat-resolution')
    ),
  };
}

function createActiveEvent(
  pool: string,
  seed: number,
  eventRegistry: EventRegistry,
  session: ExpeditionSession
): ActiveEncounter {
  const selectionRandom = createSeededRandom(deriveSeed(seed, 'event-selection'));
  const model = eventRegistry.select(pool, selectionRandom, session.seenEventIds);
  session.seenEventIds.push(model.id);
  return {
    kind: 'event',
    modelId: model.id,
    seed: deriveSeed(seed, 'event-resolution'),
  };
}

function healthDetails(squad: CombatantState[]): string[] {
  return squad.map(
    (member) => `${member.name}: ${member.health}/${member.maxHealth} HP`
  );
}

function hasLivingSquad(session: ExpeditionSession): boolean {
  return getEquippedSquad(session).some(
    (member) => (session.squadHealth[member.id] ?? member.maxHealth) > 0
  );
}

function finishEncounter(session: ExpeditionSession): void {
  session.phase = 'summary';
}

function assertEncounterPhase(session: ExpeditionSession): void {
  if (session.phase !== 'encounter' || session.status !== 'active') {
    throw new Error('The expedition is not awaiting an encounter action.');
  }
}

function cloneSession(session: ExpeditionSession): ExpeditionSession {
  const clone: ExpeditionSession = {
    schemaVersion: session.schemaVersion,
    baseStatsVersion: session.baseStatsVersion,
    seed: session.seed,
    ...(session.area ? { area: cloneArea(session.area) } : {}),
    seenEventIds: [...(session.seenEventIds ?? [])],
    plan: {
      ...session.plan,
      encounters: session.plan.encounters.map((encounter) => ({ ...encounter })),
    },
    currentIndex: session.currentIndex,
    phase: session.phase,
    status: session.status,
    squadHealth: { ...session.squadHealth },
    loadouts: cloneLoadouts(session.loadouts ?? prototypeLoadouts),
    bonusCrowns: session.bonusCrowns,
    rareRewards: [...session.rareRewards],
    rewardsGranted: session.rewardsGranted ?? false,
    resultsAcknowledged: session.resultsAcknowledged ?? false,
    pendingEquipmentRewards: (session.pendingEquipmentRewards ?? []).map(
      (item) => ({ ...item })
    ),
    activeEncounter:
      session.activeEncounter?.kind === 'combat'
        ? {
            kind: 'combat',
            planned: { ...session.activeEncounter.planned },
            state: {
              ...session.activeEncounter.state,
              turnOrder: [...session.activeEncounter.state.turnOrder],
              skillAvailableRounds: Object.fromEntries(
                Object.entries(
                  session.activeEncounter.state.skillAvailableRounds ?? {}
                ).map(([actorId, cooldowns]) => [
                  actorId,
                  { ...cooldowns },
                ])
              ),
              squad: session.activeEncounter.state.squad.map((member) => ({
                ...member,
              })),
              enemies: session.activeEncounter.state.enemies.map((enemy) => ({
                ...enemy,
              })),
              recentActions:
                session.activeEncounter.state.recentActions.map((entry) => ({
                  ...entry,
                  targetIds: [...entry.targetIds],
                })),
            },
          }
        : session.activeEncounter
          ? { ...session.activeEncounter }
          : undefined,
  };

  if (session.summary) {
    clone.summary = {
      ...session.summary,
      details: [...session.summary.details],
    };
  }

  return clone;
}

function cloneLoadouts(
  loadouts: Record<string, EquipmentLoadout>
): Record<string, EquipmentLoadout> {
  return Object.fromEntries(
    Object.entries(loadouts).map(([memberId, loadout]) => [
      memberId,
      { ...loadout },
    ])
  );
}

function cloneArea(area: PlayableArea): PlayableArea {
  return {
    ...area,
    levelRange: { ...area.levelRange },
    planConfig: {
      ...area.planConfig,
      normalEventPools: [...area.planConfig.normalEventPools],
    },
    equipmentDrops: {
      ...area.equipmentDrops,
      themeTags: [...area.equipmentDrops.themeTags],
    },
  };
}
