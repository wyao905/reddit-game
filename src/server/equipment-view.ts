import { prototypeSquad } from '../game/combat/fixtures.js';
import { equipSquad } from '../game/equipment/loadout.js';
import {
  createDefinitionLoadoutSnapshot,
  type EquipmentInstance,
  type EquipmentProfile,
} from '../game/equipment/profile.js';
import { prototypeEquipmentRegistry } from '../game/equipment/registry.js';
import type { EquipmentSlot } from '../game/equipment/types.js';
import { prototypeSkillRegistry } from '../game/skills/registry.js';
import type { ProgressionProfile } from '../game/progression/profile.js';
import { experienceToNextLevel } from '../game/progression/experience.js';
import type { SquadMemberId } from '../game/squad/identity.js';
import { buildingBonuses } from '../game/world/building-bonuses.js';
import type { FactionProgress } from '../game/world/access.js';
import { createSquadBaseCombatants } from '../game/squad/stats.js';
import type {
  CombatantView,
  EquipmentPreviewStats,
  EquipmentSlotView,
  PreparationView,
} from '../shared/api.js';

const equipmentSlots: Array<{ slot: EquipmentSlot; label: string }> = [
  { slot: 'mainHand', label: 'Main' },
  { slot: 'secondary', label: 'Secondary' },
  { slot: 'head', label: 'Head' },
  { slot: 'chest', label: 'Chest' },
  { slot: 'leggings', label: 'Leggings' },
  { slot: 'accessory', label: 'Accessory' },
];

export function createPreparationView(
  profile: EquipmentProfile,
  progression: ProgressionProfile,
  settlement?: FactionProgress
): PreparationView {
  const bonuses = buildingBonuses(settlement);
  const definitionLoadouts = createDefinitionLoadoutSnapshot(profile);
  const squadBase = createSquadBaseCombatants(progression);
  const equippedSquad = equipSquad(
    squadBase,
    definitionLoadouts,
    prototypeEquipmentRegistry
  );
  const equippedLocations = new Map<
    string,
    { memberId: string; memberName: string; slot: EquipmentSlot }
  >();
  for (const [memberId, loadout] of Object.entries(profile.loadouts)) {
    for (const [slot, instanceId] of Object.entries(loadout)) {
      equippedLocations.set(instanceId, {
        memberId,
        memberName: progression.memberNames[memberId as SquadMemberId] ?? memberId,
        slot: slot as EquipmentSlot,
      });
    }
  }

  return {
    revision: profile.revision,
    progressionRevision: progression.revision,
    crowns: progression.resources.crowns,
    squadLevel: progression.squadLevel,
    experienceIntoLevel: progression.experienceIntoLevel,
    experienceToNextLevel: experienceToNextLevel(progression.squadLevel),
    members: equippedSquad.map((member) => {
      const base = squadBase.find((candidate) => candidate.id === member.id)!;
      return ({
      ...toCombatantView({ ...member, attack: member.attack + bonuses.attack,
        defense: member.defense + bonuses.defense, magic: member.magic + bonuses.magic,
        resistance: member.resistance + bonuses.resistance }),
      name: progression.memberNames[member.id as SquadMemberId] ?? member.name,
      blockChance: member.blockChance,
      attributePoints: { ...progression.attributeAllocations[member.id as SquadMemberId] },
      baseStats: toPreviewStats({ ...base,
        attack: base.attack + bonuses.attack, defense: base.defense + bonuses.defense,
        magic: base.magic + bonuses.magic, resistance: base.resistance + bonuses.resistance }),
      equipment: createEquipmentView(profile, member.id),
      skills: member.availableSkillIds.map((skillId) => {
        const skill = prototypeSkillRegistry.get(skillId);
        return {
          id: skill.id,
          name: skill.name,
          description: skill.description,
        };
      }),
      });
    }),
    inventory: profile.inventory.map((instance) =>
      createEquipmentInventoryItemView(
        instance,
        equippedLocations.get(instance.instanceId)
      )
    ),
  };
}

export function createEquipmentInventoryItemView(
  instance: EquipmentInstance,
  equipped?: {
    memberId: string;
    memberName: string;
    slot: EquipmentSlot;
  }
) {
  const definition = prototypeEquipmentRegistry.get(instance.definitionId);
  return {
    instanceId: instance.instanceId,
    definitionId: definition.id,
    name: definition.name,
    description: definition.description,
    rarity: definition.rarity,
    itemLevel: definition.itemLevel,
    themeTags: [...definition.themeTags],
    allowedSlots: [...definition.allowedSlots],
    ...(definition.handUsage === undefined
      ? {}
      : { handUsage: definition.handUsage }),
    bonuses: Object.fromEntries(
      Object.entries(definition.bonuses).filter(
        (entry): entry is [string, number] => entry[1] !== undefined
      )
    ),
    skills: definition.skillIds.map((skillId) => {
      const skill = prototypeSkillRegistry.get(skillId);
      return {
        id: skill.id,
        name: skill.name,
        description: skill.description,
      };
    }),
    ...(equipped ? { equipped } : {}),
  };
}

function toPreviewStats(
  combatant: (typeof prototypeSquad)[number]
): EquipmentPreviewStats {
  return {
    maxHealth: combatant.maxHealth,
    attack: combatant.attack,
    defense: combatant.defense,
    magic: combatant.magic,
    resistance: combatant.resistance,
    speed: combatant.speed,
    criticalChance: combatant.criticalChance,
    criticalDamage: combatant.criticalDamage,
    blockChance: combatant.blockChance ?? 0,
  };
}

function createEquipmentView(
  profile: EquipmentProfile,
  memberId: string
): EquipmentSlotView[] {
  const loadout = profile.loadouts[memberId] ?? {};
  return equipmentSlots.map(({ slot, label }) => {
    const instanceId = loadout[slot];
    if (!instanceId) return { slot, label };
    const instance = profile.inventory.find(
      (candidate) => candidate.instanceId === instanceId
    );
    if (!instance) throw new Error(`Unknown equipment instance "${instanceId}".`);
    const definition = prototypeEquipmentRegistry.get(instance.definitionId);
    return {
      slot,
      label,
      item: { id: definition.id, instanceId, name: definition.name },
    };
  });
}

function toCombatantView(combatant: (typeof prototypeSquad)[number]): CombatantView {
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
