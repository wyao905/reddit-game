import { prototypeEquipmentRegistry } from '../equipment/registry.js';
import type { WeaponClassification } from '../equipment/types.js';
import type { AutoCombatSquadMember } from '../../shared/auto-combat.js';

export function skillClassifications(
  member: AutoCombatSquadMember,
  slot: 'mainHand' | 'secondary'
): readonly WeaponClassification[] {
  const definitionId = member.visualEquipment?.[slot];
  const skillId = slot === 'mainHand' ? member.mainSkillId : member.secondarySkillId;
  if (!definitionId || !skillId) return [];
  const definition = prototypeEquipmentRegistry.get(definitionId);
  return definition.skillIds.includes(skillId) ? definition.classifications ?? [] : [];
}
