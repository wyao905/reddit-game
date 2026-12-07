import { resolveLoadout } from '../game/equipment/loadout.js';
import { prototypeEquipmentRegistry } from '../game/equipment/registry.js';
import type { EquipmentProfile } from '../game/equipment/profile.js';
import type { EquipmentLoadout, EquipmentSlot } from '../game/equipment/types.js';
import { getActiveEventModel, getExpeditionRewards, type AutoExpeditionSession } from '../game/expedition/session.js';
import { prototypeEventRegistry } from '../game/expedition/events/registry.js';
import { prototypeSkillRegistry } from '../game/skills/registry.js';
import type { ExpeditionStageView, ExpeditionView } from '../shared/api.js';
import type { AutoCombatFight } from '../shared/auto-combat.js';
import { createEquipmentInventoryItemView } from './equipment-view.js';

export function createExpeditionView(session: AutoExpeditionSession, equipment?: EquipmentProfile,
  vault?: { capacity: number; stored: number }, marketplaceUnlocked = false): ExpeditionView {
  return {
    status: session.status,
    resultsAcknowledged: session.resultsAcknowledged,
    ...(session.area ? { areaId: session.area.id } : {}),
    position: Math.min(session.currentIndex + 1, session.plan.encounters.length),
    encounterCount: session.plan.encounters.length,
    squad: session.squad.map((member) => ({
      ...member, side: 'squad' as const,
      visualEquipment: { ...session.loadouts[member.id] },
      health: session.squadHealth[member.id] ?? member.maxHealth,
      equipment: createEquipmentView(session.loadouts[member.id] ?? {}),
      skills: [member.mainSkillId, member.secondarySkillId].filter((id): id is string => !!id).map((id) => {
        const skill = prototypeSkillRegistry.get(id);
        return { id, name: skill.name, description: skill.description };
      }),
    })),
    stage: createStage(session, equipment, vault, marketplaceUnlocked),
  };
}

function createStage(session: AutoExpeditionSession, equipment?: EquipmentProfile,
  vault?: { capacity: number; stored: number }, marketplaceUnlocked = false): ExpeditionStageView {
  const fight = session.activeEncounter?.kind === 'combat'
    ? { ...session.activeEncounter.fight,
      units: session.activeEncounter.fight.units.map((unit) => unit.side === 'squad'
        ? { ...unit, visualEquipment: { ...session.loadouts[unit.id] } } : unit) }
    : undefined;
  if (session.phase === 'complete') {
    const rewards = getExpeditionRewards(session);
    const pending = session.pendingEquipmentRewards;
    if (pending.length > 0 && !equipment) throw new Error('Equipment profile is required for pending rewards.');
    const equippedIds = new Set(Object.values(equipment?.loadouts ?? {}).flatMap((loadout) => Object.values(loadout)));
    return {
      kind: 'complete', crowns: rewards.crowns, rareRewards: rewards.rare,
      ...(session.kind === 'boss' && session.status === 'success' ? { bossVictory: true } : {}),
      equipmentRewards: pending.map((item) => createEquipmentInventoryItemView(item)),
      inventory: (equipment?.inventory ?? []).filter((item) => !equippedIds.has(item.instanceId)).map((item) => createEquipmentInventoryItemView(item)),
      ...(equipment ? { equipmentRevision: equipment.revision } : {}),
      ...(vault ? { vault } : {}),
      marketplaceUnlocked,
      ...(session.experienceResult ? { experienceResult: session.experienceResult } : {}),
      ...(fight ? { fight: createFightBackdrop(fight) } : {}),
    };
  }
  if (session.phase === 'summary') {
    if (!session.summary) throw new Error('Expedition summary is missing.');
    return { kind: 'summary', ...session.summary, ...(fight ? { fight: createFightBackdrop(fight) } : {}) };
  }
  if (session.phase === 'choose') return { kind: 'choose', offers: session.offers, buffs: session.buffs,
    ...(fight ? { fight: createFightBackdrop(fight) } : {}), ...(session.summary ? { summary: session.summary } : {}) };
  if (fight) return { kind: 'auto-combat', fight, buffs: session.buffs };
  const event = getActiveEventModel(session, prototypeEventRegistry);
  if (!event) throw new Error('Expedition encounter is missing.');
  return { kind: 'event', title: event.title, description: event.description,
    options: event.choices.map((choice) => ({ action: choice.id, label: choice.label, description: choice.description })) };
}

function createFightBackdrop(fight: AutoCombatFight): AutoCombatFight {
  const health = new Map(fight.units.map((unit) => [unit.id, unit.health]));
  for (const action of fight.actions) health.set(action.targetId, action.targetHealthAfter);
  return { ...fight, actions: [],
    units: fight.units.map((unit) => ({ ...unit, health: health.get(unit.id) ?? unit.health })) };
}

const equipmentSlots: Array<{ slot: EquipmentSlot; label: string }> = [
  { slot: 'mainHand', label: 'Main Hand' }, { slot: 'secondary', label: 'Secondary' },
  { slot: 'head', label: 'Head' }, { slot: 'chest', label: 'Chest' },
  { slot: 'leggings', label: 'Leggings' }, { slot: 'accessory', label: 'Accessory' },
];

function createEquipmentView(loadout: EquipmentLoadout) {
  const equipped = new Map(resolveLoadout(loadout, prototypeEquipmentRegistry).map((item) => [item.slot, item.definition]));
  return equipmentSlots.map(({ slot, label }) => {
    const item = equipped.get(slot);
    return { slot, label, ...(item ? { item: { id: item.id, name: item.name } } : {}) };
  });
}
