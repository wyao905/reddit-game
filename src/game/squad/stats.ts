import type { CombatantDefinition } from '../combat/types.js';
import { prototypeSquad } from '../combat/fixtures.js';
import type { ProgressionProfile } from '../progression/profile.js';
import { attributeIds, attributeStatBonus } from '../../shared/attributes.js';
import type { SquadMemberId } from './identity.js';

export function createSquadBaseCombatants(progression?: ProgressionProfile): CombatantDefinition[] {
  return prototypeSquad.map((member) => {
    const points = progression?.attributeAllocations[member.id as SquadMemberId];
    const combatant = { ...member };
    if (points) {
      for (const attribute of attributeIds) {
        combatant[attribute] += attributeStatBonus(attribute, points[attribute]);
      }
    }
    return combatant;
  });
}
