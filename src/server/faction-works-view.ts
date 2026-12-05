import type { ProgressionProfile } from '../game/progression/profile.js';
import type { FactionProgress } from '../game/world/access.js';
import { factions } from '../game/world/areas.js';
import { factionInitiatives } from '../game/world/initiatives.js';
import type { FactionWorksView } from '../shared/api.js';

export function createFactionWorksView(profile: ProgressionProfile, progress: FactionProgress): FactionWorksView {
  if (profile.factionChoice.status !== 'selected' || profile.factionChoice.factionId !== progress.factionId) {
    throw new Error('Choose your faction first.');
  }
  return {
    factionName: factions[progress.factionId].name,
    crowns: profile.resources.crowns,
    progressionRevision: profile.revision,
    initiatives: factionInitiatives(progress.factionId).map((initiative) => {
      const funded = progress.funding[initiative.id]!;
      return {
        id: initiative.id,
        kind: initiative.kind,
        name: initiative.name,
        description: initiative.description,
        targetCrowns: funded.targetCrowns,
        contributedCrowns: funded.contributedCrowns,
        personalContributedCrowns: profile.contributedCrowns[`${progress.factionId}:${initiative.id}`] ?? 0,
      };
    }),
  };
}
