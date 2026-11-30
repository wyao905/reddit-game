import type { CombatantDefinition } from '../game/combat/types.js';
import { resolveLoadout } from '../game/equipment/loadout.js';
import { prototypeEquipmentRegistry } from '../game/equipment/registry.js';
import type { EquipmentLoadout, EquipmentSlot } from '../game/equipment/types.js';
import { prototypeEventRegistry } from '../game/expedition/events/registry.js';
import {
  getEquippedSquad,
  getActiveEventModel,
  getExpeditionRewards,
  type ExpeditionSession,
} from '../game/expedition/session.js';
import { prototypeSkillRegistry } from '../game/skills/registry.js';
import type {
  CombatantView,
  ExpeditionStageView,
  ExpeditionView,
} from '../shared/api.js';

export function createExpeditionView(
  session: ExpeditionSession
): ExpeditionView {
  const equippedSquad = getEquippedSquad(session);
  const activeCombat =
    session.activeEncounter?.kind === 'combat'
      ? session.activeEncounter.state
      : undefined;
  return {
    status: session.status,
    position: Math.min(
      session.currentIndex + 1,
      session.plan.encounters.length
    ),
    encounterCount: session.plan.encounters.length,
    squad: equippedSquad.map((member) => ({
      ...toCombatantView(member),
      health:
        activeCombat?.squad.find((candidate) => candidate.id === member.id)
          ?.health ?? session.squadHealth[member.id] ?? member.maxHealth,
      blockChance: member.blockChance,
      equipment: createEquipmentView(session.loadouts?.[member.id] ?? {}),
      skills: member.availableSkillIds.map((skillId) => {
        const skill = prototypeSkillRegistry.get(skillId);
        return {
          id: skill.id,
          name: skill.name,
          description: skill.description,
        };
      }),
    })),
    stage: createStage(session),
    playback: createPlayback(activeCombat?.recentActions ?? []),
  };
}

function createStage(session: ExpeditionSession): ExpeditionStageView {
  if (session.phase === 'complete') {
    const rewards = getExpeditionRewards(session);
    return {
      kind: 'complete',
      supplies: rewards.supplies,
      rareRewards: rewards.rare,
    };
  }

  if (session.phase === 'summary') {
    if (!session.summary) throw new Error('Expedition summary is missing.');
    return { kind: 'summary', ...session.summary };
  }

  if (session.activeEncounter?.kind === 'combat') {
    const combat = session.activeEncounter.state;
    if (!combat.currentActorId) {
      throw new Error('Active combat is missing its current squad turn.');
    }
    const currentActor = combat.squad.find(
      (member) => member.id === combat.currentActorId
    );
    if (!currentActor) throw new Error('Current squad actor is missing.');
    return {
      kind: 'combat',
      combat: {
        name: combat.encounterName,
        round: combat.round,
        version: combat.version,
        currentActorId: combat.currentActorId,
        combatants: [...combat.squad, ...combat.enemies].map((unit) => ({
          ...toCombatantView(unit),
          health: unit.health,
        })),
        skills: (currentActor.availableSkillIds ?? []).map((skillId) => {
          const skill = prototypeSkillRegistry.get(skillId);
          const availableRound =
            combat.skillAvailableRounds?.[currentActor.id]?.[skillId] ?? 0;
          return {
            id: skill.id,
            name: skill.name,
            description: skill.description,
            iconKey: skill.iconKey,
            cooldownRemaining: Math.max(0, availableRound - combat.round),
            targeting: { ...skill.targeting },
          };
        }),
        recentActions: createPlayback(combat.recentActions),
      },
    };
  }

  const event = getActiveEventModel(session, prototypeEventRegistry);
  if (!event) throw new Error('Expedition encounter is missing.');
  return {
    kind: 'event',
    title: event.title,
    description: event.description,
    options: event.choices.map((choice) => ({
      action: choice.id,
      label: choice.label,
      description: choice.description,
    })),
  };
}

function createPlayback(
  entries: NonNullable<
    Extract<ExpeditionSession['activeEncounter'], { kind: 'combat' }>
  >['state']['recentActions']
) {
  return entries.flatMap((entry) => {
    const targetId = entry.targetIds[0];
    return targetId
      ? [{
          actorId: entry.actorId,
          targetId,
          message: entry.message,
          critical: entry.critical ?? false,
          blocked: entry.blocked ?? false,
          effect: entry.effect,
          ...(entry.amount === undefined ? {} : { amount: entry.amount }),
          targetHealthAfter: entry.targetHealthAfter,
        }]
      : [];
  });
}

function toCombatantView(
  combatant: CombatantDefinition
): CombatantView {
  return {
    id: combatant.id,
    name: combatant.name,
    side: combatant.side,
    maxHealth: combatant.maxHealth,
    attack: combatant.attack,
    defense: combatant.defense,
    magic: combatant.magic,
    resistance: combatant.resistance,
    speed: combatant.speed,
    criticalChance: combatant.criticalChance,
    criticalDamage: combatant.criticalDamage,
  };
}

const equipmentSlots: Array<{ slot: EquipmentSlot; label: string }> = [
  { slot: 'mainHand', label: 'Main Hand' },
  { slot: 'secondary', label: 'Secondary' },
  { slot: 'head', label: 'Head' },
  { slot: 'chest', label: 'Chest' },
  { slot: 'leggings', label: 'Leggings' },
  { slot: 'accessory', label: 'Accessory' },
];

function createEquipmentView(loadout: EquipmentLoadout) {
  const equipped = new Map(
    resolveLoadout(loadout, prototypeEquipmentRegistry).map((item) => [
      item.slot,
      item.definition,
    ])
  );

  return equipmentSlots.map(({ slot, label }) => {
    const item = equipped.get(slot);
    return {
      slot,
      label,
      ...(item ? { item: { id: item.id, name: item.name } } : {}),
    };
  });
}
