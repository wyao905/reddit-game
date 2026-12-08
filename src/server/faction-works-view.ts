import type { ProgressionProfile } from '../game/progression/profile.js';
import type { FactionProgress } from '../game/world/access.js';
import { factions } from '../game/world/areas.js';
import { factionInitiatives } from '../game/world/initiatives.js';
import type { FactionWorksView } from '../shared/api.js';
import type { EquipmentProfile } from '../game/equipment/profile.js';

export function createFactionWorksView(profile: ProgressionProfile, progress: FactionProgress,
  equipment?: EquipmentProfile): FactionWorksView {
  if (progress.factionId !== 'argent-vanguard') throw new Error('Settlement progress is invalid.');
  return {
    factionName: factions[progress.factionId].name,
    crowns: profile.resources.crowns,
    progressionRevision: profile.revision,
    equipmentRevision: equipment?.revision ?? 0,
    initiatives: factionInitiatives(progress.factionId).filter((initiative) => {
      if (initiative.id === 'archive') return false;
      const match = /^(armourer|tailor|weaponsmith|spellforge)-([2-3])$/.exec(initiative.id);
      return !match || progress.funding[`${match[1]}-${Number(match[2]) - 1}`]?.contributedCrowns ===
        progress.funding[`${match[1]}-${Number(match[2]) - 1}`]?.targetCrowns;
    }).map((initiative) => {
      const funded = progress.funding[initiative.id]!;
      return {
        id: initiative.id,
        kind: initiative.kind,
        name: initiative.name,
        description: initiative.description,
        targetCrowns: funded.targetCrowns,
        contributedCrowns: funded.contributedCrowns,
      };
    }),
  };
}
