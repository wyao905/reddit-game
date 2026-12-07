import { prototypeCombatEncounterRegistry } from '../combat/encounters/registry.js';
import { prototypeEnemyRegistry } from '../combat/enemies/registry.js';
import { prototypeSquad } from '../combat/fixtures.js';
import { equipSquad } from '../equipment/loadout.js';
import { migrateEquipmentDefinitionId } from '../equipment/profile.js';
import { prototypeLoadouts } from '../equipment/prototype-loadouts.js';
import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import type { EquipmentLoadout } from '../equipment/types.js';
import { addAutoCombatBuff, drawAutoCombatOffers } from '../auto-combat/buffs.js';
import { activeAutoCombatBuffs, applyAutoCombatBuffOnSelect } from '../auto-combat/buff-models.js';
import { resolveAutoCombatFight } from '../auto-combat/engine.js';
import { createSeededRandom, deriveSeed } from '../random.js';
import type { PendingEquipmentReward } from '../rewards/pending-equipment.js';
import type { RewardBundle } from '../rewards/types.js';
import type { AutoCombatBuffId, AutoCombatBuffRanks, AutoCombatFight, AutoCombatSquadMember } from '../../shared/auto-combat.js';
import type { ExperienceResult } from '../../shared/experience.js';
import type { PlayableArea } from '../world/areas.js';
import { materializeCombatEncounter } from './combat-materializer.js';
import { applyEventEffects, type EventEffectState } from './events/effects.js';
import type { EventModel } from './events/event-model.js';
import type { EventRegistry } from './events/registry.js';
import { prototypeAreaLevels, prototypeExpeditionRewards, prototypePlanConfig } from './prototype-content.js';
import { generateExpeditionPlan } from './planner.js';
import type { ExpeditionPlan, PlannedCombatEncounter } from './types.js';
import { legacyMemberNames, migrateSquadMemberId, migrateSquadMemberRecord, type SquadMemberId } from '../squad/identity.js';

export type ExpeditionStatus = 'active' | 'success' | 'failure';
// Restore final rare-event rolls when their content and rewards are designed.
const FINAL_RARE_EVENTS_ENABLED = false;
export type ExpeditionKind = 'normal' | 'boss';
export type ExpeditionPhase = 'encounter' | 'summary' | 'choose' | 'complete';
export interface EncounterSummary { title: string; description: string; details: string[] }
export type ActiveEncounter =
  | { kind: 'combat'; fight: AutoCombatFight; experienceByEnemyId?: Record<string, number> }
  | { kind: 'event'; modelId: string; seed: number };

export interface AutoExpeditionSession {
  schemaVersion: 9;
  seed: number;
  kind: ExpeditionKind;
  area?: PlayableArea;
  plan: ExpeditionPlan;
  currentIndex: number;
  phase: ExpeditionPhase;
  status: ExpeditionStatus;
  squad: AutoCombatSquadMember[];
  squadHealth: Record<string, number>;
  loadouts: Record<string, EquipmentLoadout>;
  buffs: AutoCombatBuffRanks;
  offers: AutoCombatBuffId[];
  seenEventIds: string[];
  bonusCrowns: number;
  experienceEarned: number;
  experienceResult?: ExperienceResult;
  rareRewards: string[];
  rewardsGranted: boolean;
  resultsAcknowledged: boolean;
  pendingEquipmentRewards: PendingEquipmentReward[];
  activeEncounter?: ActiveEncounter;
  summary?: EncounterSummary;
}

export function createAutoExpeditionSession(
  seed: number,
  registry: EventRegistry,
  squad: AutoCombatSquadMember[],
  loadouts: Record<string, EquipmentLoadout>,
  area?: PlayableArea,
  kind: ExpeditionKind = 'normal',
  successfulNormalRuns = 0
): AutoExpeditionSession {
  if (kind === 'boss' && !area?.boss) throw new Error('This area has no boss expedition.');
  const plan = generateExpeditionPlan(seed, area?.levelRange ?? prototypeAreaLevels,
    kind === 'boss' && area ? { ...area.planConfig, rareEventChance: 0 }
      : area?.planConfig ?? prototypePlanConfig);
  if (kind === 'normal' && area?.boss && successfulNormalRuns === area.boss.requiredVictories - 1) {
    const final = plan.encounters.at(-1);
    if (!final || final.kind !== 'final') throw new Error('Expedition finale is missing.');
    plan.encounters[plan.encounters.length - 1] = { kind: 'event', position: final.position,
      seed: final.seed, eventNumber: area.planConfig.normalEventPools.length + 1,
      eventPool: area.boss.discoveryEventPool };
  }
  const session: AutoExpeditionSession = {
    schemaVersion: 9, seed, kind, ...(area ? { area } : {}),
    plan,
    currentIndex: 0, phase: 'encounter', status: 'active',
    squad: squad.map((member) => ({ ...member })),
    squadHealth: Object.fromEntries(squad.map((member) => [member.id, member.maxHealth])),
    loadouts: clone(loadouts), buffs: {}, offers: [], seenEventIds: [],
    bonusCrowns: 0, experienceEarned: 0, rareRewards: [], rewardsGranted: false, resultsAcknowledged: false,
    pendingEquipmentRewards: [],
  };
  return enterEncounter(session, registry);
}

export function migrateAutoExpeditionSession(value: unknown): AutoExpeditionSession | undefined {
  if (!value || typeof value !== 'object') throw new Error('Expedition session is invalid.');
  const stored = value as Record<string, unknown>;
  if (stored.schemaVersion === 9) return stored as unknown as AutoExpeditionSession;
  if (stored.schemaVersion === 8) {
    return { ...(stored as unknown as AutoExpeditionSession), schemaVersion: 9, kind: 'normal' };
  }
  if (stored.schemaVersion === 7) {
    return { ...(stored as unknown as AutoExpeditionSession), schemaVersion: 9, kind: 'normal', experienceEarned: 0 };
  }
  if (stored.schemaVersion === 6) {
    const old = stored as unknown as AutoExpeditionSession;
    const activeEncounter = old.activeEncounter?.kind === 'combat'
      ? { kind: 'combat' as const, fight: {
          ...old.activeEncounter.fight,
          units: old.activeEncounter.fight.units.map((unit) => ({
            ...unit, id: unit.side === 'squad' ? migrateSquadMemberId(unit.id) : unit.id,
          })),
          actions: old.activeEncounter.fight.actions.map((action) => ({
            ...action,
            actorId: migrateSquadMemberId(action.actorId),
            targetId: migrateSquadMemberId(action.targetId),
          })),
          squadHealth: migrateSquadMemberRecord(old.activeEncounter.fight.squadHealth),
        } }
      : old.activeEncounter;
    return { ...old, schemaVersion: 9, kind: 'normal', experienceEarned: 0,
      squad: old.squad.map((member) => ({ ...member, id: migrateSquadMemberId(member.id) })),
      squadHealth: migrateSquadMemberRecord(old.squadHealth),
      loadouts: migrateSquadMemberRecord(old.loadouts),
      ...(activeEncounter ? { activeEncounter } : {}),
    };
  }
  if (stored.schemaVersion !== undefined &&
    (typeof stored.schemaVersion !== 'number' || stored.schemaVersion < 1 || stored.schemaVersion > 5)) {
    throw new Error('Unsupported expedition session version.');
  }
  // Unfinished turn-based runs are retired. Completed results remain claimable.
  if (stored.phase !== 'complete') return undefined;
  const legacyLoadouts = (stored.loadouts ?? prototypeLoadouts) as Record<string, EquipmentLoadout & { offHand?: string }>;
  const loadouts: Record<string, EquipmentLoadout> = Object.fromEntries(
    Object.entries(legacyLoadouts).map(([memberId, source]) => {
      const { offHand, ...current } = source;
      const migrated = Object.fromEntries(Object.entries(current).map(([slot, id]) =>
        [slot, migrateEquipmentDefinitionId(id)]));
      if (offHand && !migrated.secondary) migrated.secondary = migrateEquipmentDefinitionId(offHand);
      return [migrateSquadMemberId(memberId), migrated];
    })
  );
  const squad = equipSquad(prototypeSquad, loadouts, prototypeEquipmentRegistry).map((member) => ({
    id: member.id, name: legacyMemberNames[member.id as SquadMemberId], maxHealth: member.maxHealth,
    attack: member.attack, defense: member.defense, magic: member.magic,
    resistance: member.resistance, speed: member.speed,
    criticalChance: member.criticalChance, criticalDamage: member.criticalDamage,
    blockChance: member.blockChance,
  }));
  return {
    schemaVersion: 9, seed: stored.seed as number, kind: 'normal',
    ...(stored.area ? { area: stored.area as PlayableArea } : {}),
    plan: stored.plan as ExpeditionPlan,
    currentIndex: stored.currentIndex as number,
    phase: 'complete', status: stored.status as ExpeditionStatus,
    squad, squadHealth: migrateSquadMemberRecord((stored.squadHealth ?? {}) as Record<string, number>),
    loadouts, buffs: {}, offers: [], seenEventIds: (stored.seenEventIds ?? []) as string[],
    bonusCrowns: (stored.bonusCrowns ?? stored.bonusSupplies ?? 0) as number,
    experienceEarned: 0,
    rareRewards: (stored.rareRewards ?? []) as string[],
    rewardsGranted: Boolean(stored.rewardsGranted),
    resultsAcknowledged: Boolean(stored.resultsAcknowledged),
    pendingEquipmentRewards: (stored.pendingEquipmentRewards ?? []) as PendingEquipmentReward[],
  };
}

export function getEquippedSquad(session: AutoExpeditionSession) {
  return equipSquad(prototypeSquad, session.loadouts, prototypeEquipmentRegistry).map((equipped) => {
    const snapshot = session.squad.find((member) => member.id === equipped.id);
    if (!snapshot) throw new Error('Expedition squad snapshot is incomplete.');
    const unit = { ...snapshot, side: 'squad' as const, health: session.squadHealth[snapshot.id] ?? snapshot.maxHealth };
    for (const { model, rank } of activeAutoCombatBuffs(session.buffs)) model.applyStats?.(unit, rank);
    return { ...equipped, name: snapshot.name, maxHealth: unit.maxHealth, attack: unit.attack,
      defense: unit.defense, magic: unit.magic, resistance: unit.resistance,
      speed: unit.speed, criticalChance: unit.criticalChance,
      criticalDamage: unit.criticalDamage, blockChance: unit.blockChance };
  });
}

export function getActiveEventModel(session: AutoExpeditionSession, registry: EventRegistry): EventModel | undefined {
  return session.activeEncounter?.kind === 'event' ? registry.get(session.activeEncounter.modelId) : undefined;
}

export function resolveExpeditionEvent(current: AutoExpeditionSession, action: string, registry: EventRegistry): AutoExpeditionSession {
  if (current.phase !== 'encounter' || current.activeEncounter?.kind !== 'event') {
    throw new Error('The expedition is not awaiting an event choice.');
  }
  const session = clone(current);
  const active = session.activeEncounter as Extract<ActiveEncounter, { kind: 'event' }>;
  const resolution = registry.get(active.modelId).resolve(action, createSeededRandom(active.seed));
  const state: EventEffectState = {
    squad: getEquippedSquad(session), squadHealth: session.squadHealth,
    bonusCrowns: session.bonusCrowns, rareRewards: session.rareRewards,
  };
  const details = applyEventEffects(resolution.effects, state);
  session.bonusCrowns = state.bonusCrowns;
  if (!Object.values(session.squadHealth).some((health) => health > 0)) session.status = 'failure';
  session.summary = { title: resolution.title, description: resolution.description,
    details: [...(resolution.details ?? []), ...details] };
  session.phase = 'summary';
  return session;
}

export function advanceAutoExpedition(current: AutoExpeditionSession, registry: EventRegistry): AutoExpeditionSession {
  const session = clone(current);
  if (session.phase === 'encounter' && session.activeEncounter?.kind === 'combat') {
    const combat = session.activeEncounter;
    const fight = combat.fight;
    const defeated = new Set(fight.defeatedEnemyIds ?? []);
    const fightExperience = [...defeated].reduce((total, id) =>
      total + (combat.experienceByEnemyId?.[id] ?? 0), 0);
    session.experienceEarned += fightExperience;
    session.squadHealth = { ...fight.squadHealth };
    if (fight.result !== 'victory') session.status = 'failure';
    session.summary = {
      title: fight.result === 'victory' ? 'Encounter Cleared' : 'Expedition Defeated',
      description: fight.result === 'timeout' ? 'The squad ran out of time.' :
        fight.result === 'victory' ? `The squad defeated ${fight.name}.` : `${fight.name} defeated the squad.`,
      details: session.squad.map((member) => `${member.name}: ${session.squadHealth[member.id] ?? 0}/${member.maxHealth} HP`),
    };
    session.summary.details.push(session.status === 'failure'
      ? 'All XP from this expedition is lost on failure.'
      : `${fightExperience} XP from defeated enemies.`);
    if (session.status !== 'active' || session.currentIndex === session.plan.encounters.length - 1) {
      if (session.status === 'active') session.status = 'success';
      session.phase = 'complete';
    } else {
      session.offers = drawAutoCombatOffers(
        createSeededRandom(deriveSeed(session.seed, `offers-${session.currentIndex}`)),
        session.squad
      );
      session.phase = 'choose';
    }
    return session;
  }
  if (session.phase !== 'summary') throw new Error('Continue from the encounter summary.');
  delete session.summary;
  if (session.status !== 'active' || session.currentIndex === session.plan.encounters.length - 1) {
    if (session.status === 'active') session.status = 'success';
    session.phase = 'complete';
    return session;
  }
  if (session.activeEncounter?.kind === 'combat') {
    // A saved summary from the earlier flow still leads to its combat reward.
    session.offers = drawAutoCombatOffers(
      createSeededRandom(deriveSeed(session.seed, `offers-${session.currentIndex}`)),
      session.squad
    );
    session.phase = 'choose';
    return session;
  }
  session.currentIndex += 1;
  session.phase = 'encounter';
  return enterEncounter(session, registry);
}

export function chooseExpeditionBuff(current: AutoExpeditionSession, id: AutoCombatBuffId, registry: EventRegistry): AutoExpeditionSession {
  if (current.phase !== 'choose' || !current.offers.includes(id)) throw new Error('Choose one of the offered upgrades.');
  const session = clone(current);
  session.buffs = addAutoCombatBuff(session.buffs, id);
  applyAutoCombatBuffOnSelect(id, session.squadHealth, session.buffs[id]!);
  session.offers = [];
  delete session.summary;
  session.currentIndex += 1;
  session.phase = 'encounter';
  return enterEncounter(session, registry);
}

export function acknowledgeExpeditionResults(current: AutoExpeditionSession): AutoExpeditionSession {
  if (current.phase !== 'complete' || !current.rewardsGranted) throw new Error('Expedition results are not ready to close.');
  if (current.pendingEquipmentRewards.length > 0) throw new Error('Resolve pending equipment rewards first.');
  return { ...current, resultsAcknowledged: true };
}

export function getExpeditionRewards(session: AutoExpeditionSession) {
  if (session.phase !== 'complete') throw new Error('Rewards are only available after an expedition ends.');
  return session.status === 'failure'
    ? { crowns: prototypeExpeditionRewards.failureCrowns, rare: [] as string[] }
    : { crowns: prototypeExpeditionRewards.successCrowns + session.bonusCrowns +
        (session.kind === 'boss' ? prototypeExpeditionRewards.bossBonusCrowns : 0),
      rare: [...session.rareRewards] };
}

export function getExpeditionRewardBundle(session: AutoExpeditionSession): RewardBundle {
  const rewards = getExpeditionRewards(session);
  if (session.status === 'failure') return { grants: [], rareDiscoveries: [] };
  return { grants: [
    { type: 'resource', resourceId: 'crowns', amount: rewards.crowns },
    ...(session.experienceEarned > 0 ? [{ type: 'experience' as const, amount: session.experienceEarned }] : []),
  ], rareDiscoveries: rewards.rare };
}

function enterEncounter(session: AutoExpeditionSession, registry: EventRegistry): AutoExpeditionSession {
  const planned = session.plan.encounters[session.currentIndex];
  if (!planned) throw new Error('The expedition has no current encounter.');
  if (planned.kind === 'event') {
    session.activeEncounter = selectEvent(planned.eventPool, planned.seed, session, registry);
  } else if (planned.kind === 'final' && FINAL_RARE_EVENTS_ENABLED &&
    createSeededRandom(deriveSeed(planned.seed, 'final-roll')).next() < planned.rareEventChance) {
    session.activeEncounter = selectEvent(planned.rareEventPool, deriveSeed(planned.seed, 'rare-event'), session, registry);
  } else {
    const combat: PlannedCombatEncounter = planned.kind === 'combat' ? planned : {
      kind: 'combat', position: planned.position, seed: deriveSeed(planned.seed, 'combat'),
      combatNumber: planned.combatNumber, level: planned.level, difficulty: planned.difficulty,
    };
    const pool = session.kind === 'boss' && planned.kind === 'final'
      ? session.area?.boss?.combatPool : session.area?.combatPool;
    const encounter = materializeCombatEncounter(combat, getEquippedSquad(session),
      prototypeCombatEncounterRegistry, prototypeEnemyRegistry, pool);
    session.activeEncounter = { kind: 'combat', experienceByEnemyId: encounter.experienceByEnemyId,
      fight: resolveAutoCombatFight(combat.combatNumber,
      encounter, session.squad, session.buffs, session.squadHealth,
      deriveSeed(combat.seed, 'combat-resolution')) };
  }
  return session;
}

function selectEvent(pool: string, seed: number, session: AutoExpeditionSession, registry: EventRegistry): ActiveEncounter {
  const model = registry.select(pool, createSeededRandom(deriveSeed(seed, 'event-selection')), session.seenEventIds);
  session.seenEventIds.push(model.id);
  return { kind: 'event', modelId: model.id, seed: deriveSeed(seed, 'event-resolution') };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
