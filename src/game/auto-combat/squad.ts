import { createSquadBaseCombatants } from '../squad/stats.js';
import { equipSquad } from '../equipment/loadout.js';
import { createDefinitionLoadoutSnapshot, type EquipmentProfile } from '../equipment/profile.js';
import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import type { AutoCombatSquadMember } from '../../shared/auto-combat.js';
import type { ProgressionProfile } from '../progression/profile.js';
import type { SquadMemberId } from '../squad/identity.js';

export function createAutoCombatSquadSnapshot(profile: EquipmentProfile, progression?: ProgressionProfile): AutoCombatSquadMember[] {
  const loadouts = createDefinitionLoadoutSnapshot(profile);
  return equipSquad(createSquadBaseCombatants(progression), loadouts, prototypeEquipmentRegistry).map((member) => {
    const mainId = loadouts[member.id]?.mainHand;
    const secondaryId = loadouts[member.id]?.secondary;
    const mainSkillId = mainId ? prototypeEquipmentRegistry.get(mainId).skillIds[0] : undefined;
    const secondarySkillId = secondaryId
      ? prototypeEquipmentRegistry.get(secondaryId).skillIds[0]
      : undefined;
    return {
      id: member.id,
      name: progression?.memberNames[member.id as SquadMemberId] ?? member.name,
      maxHealth: member.maxHealth,
      attack: member.attack,
      defense: member.defense,
      magic: member.magic,
      resistance: member.resistance,
      speed: member.speed,
      criticalChance: member.criticalChance,
      criticalDamage: member.criticalDamage,
      blockChance: member.blockChance,
      ...(mainSkillId ? { mainSkillId } : {}),
      ...(secondarySkillId ? { secondarySkillId } : {}),
    };
  });
}
