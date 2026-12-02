import type { ProgressionProfile } from '../progression/profile.js';
import { areas, type AreaDefinition, type FactionId } from './areas.js';

export interface FactionProgress {
  factionId: FactionId;
  completedProjectIds: string[];
}

export function createFactionProgress(factionId: FactionId): FactionProgress {
  return { factionId, completedProjectIds: [] };
}

export function listFactionAreas(
  profile: ProgressionProfile,
  progress: FactionProgress
): Array<{ area: AreaDefinition; available: boolean; missing: string[] }> {
  if (profile.factionChoice.status !== 'selected') {
    throw new Error('Choose a faction first.');
  }
  if (progress.factionId !== profile.factionChoice.factionId) {
    throw new Error('Faction progress does not match the player.');
  }
  return areas
    .filter((area) => area.factionId === progress.factionId)
    .map((area) => {
      const missing: string[] = [];
      if (area.unlockProjectId && !progress.completedProjectIds.includes(area.unlockProjectId)) {
        missing.push('Faction route project');
      }
      if (area.requiredBossClearId &&
        !profile.bossClears[progress.factionId]?.includes(area.requiredBossClearId)) {
        missing.push('Defeat the Frontier boss');
      }
      return { area, available: missing.length === 0, missing };
    });
}
