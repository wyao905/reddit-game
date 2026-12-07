import { createSquadBaseCombatants } from '../squad/stats.js';
import { equipSquad } from '../equipment/loadout.js';
import { createDefinitionLoadoutSnapshot, type EquipmentProfile } from '../equipment/profile.js';
import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import type { AutoCombatSquadMember } from '../../shared/auto-combat.js';
import type { ProgressionProfile } from '../progression/profile.js';
import type { SquadMemberId } from '../squad/identity.js';
import { buildingBonuses } from '../world/building-bonuses.js';
import type { FactionProgress } from '../world/access.js';

export function createAutoCombatSquadSnapshot(profile: EquipmentProfile, progression?: ProgressionProfile,
  settlement?: FactionProgress): AutoCombatSquadMember[] {
  const loadouts = createDefinitionLoadoutSnapshot(profile);
  const bonuses = buildingBonuses(settlement);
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
      visualEquipment: { ...loadouts[member.id] },
      maxHealth: member.maxHealth,
      attack: member.attack + bonuses.attack,
      defense: member.defense + bonuses.defense,
      magic: member.magic + bonuses.magic,
      resistance: member.resistance + bonuses.resistance,
      speed: member.speed,
      criticalChance: member.criticalChance,
      criticalDamage: member.criticalDamage,
      blockChance: member.blockChance,
      ...(mainSkillId ? { mainSkillId } : {}),
      ...(secondarySkillId ? { secondarySkillId } : {}),
    };
  });
}
