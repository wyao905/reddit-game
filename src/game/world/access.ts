import type { ProgressionProfile } from '../progression/profile.js';
import { areas, type AreaDefinition, type FactionId } from './areas.js';
import { factionInitiatives } from './initiatives.js';

export interface FactionProgress {
  schemaVersion: 3;
  factionId: FactionId;
  funding: Record<string, { targetCrowns: number; contributedCrowns: number }>;
}

export function createFactionProgress(factionId: FactionId): FactionProgress {
  return { schemaVersion: 3, factionId, funding: Object.fromEntries(
    factionInitiatives(factionId).map((initiative) => [initiative.id,
      { targetCrowns: initiative.targetCrowns, contributedCrowns: 0 }])
  ) };
}

export function migrateFactionProgress(value: unknown, factionId: FactionId): FactionProgress {
  if (!value || typeof value !== 'object') throw new Error('Faction progress is invalid.');
  const stored = value as Omit<Partial<FactionProgress>, 'schemaVersion'> & {
    schemaVersion?: 2 | 3;
    completedProjectIds?: string[];
  };
  if (stored.factionId !== factionId) throw new Error('Faction progress is invalid.');
  if (stored.schemaVersion !== 2 && stored.schemaVersion !== 3 && (
    stored.schemaVersion !== undefined || !Array.isArray(stored.completedProjectIds) ||
    stored.completedProjectIds.some((id) => typeof id !== 'string')
  )) throw new Error('Faction progress is invalid.');
  if ((stored.schemaVersion === 2 || stored.schemaVersion === 3) &&
    (!stored.funding || typeof stored.funding !== 'object' ||
    Array.isArray(stored.funding))) throw new Error('Faction progress is invalid.');
  const progress = stored.schemaVersion === 2 || stored.schemaVersion === 3
    ? { ...stored, schemaVersion: 3 as const, funding: { ...stored.funding } } as FactionProgress
    : { ...createFactionProgress(factionId), funding: Object.fromEntries(
        factionInitiatives(factionId).map((initiative) => [initiative.id, {
          targetCrowns: stored.completedProjectIds?.includes(initiative.id) && initiative.kind === 'route'
            ? 500 : initiative.targetCrowns,
          contributedCrowns: stored.completedProjectIds?.includes(initiative.id) && initiative.kind === 'route'
            ? 500 : 0,
        }])
      ) };
  if (stored.schemaVersion === 2) {
    for (const initiative of factionInitiatives(factionId).filter((entry) => entry.kind === 'route')) {
      const funding = progress.funding[initiative.id];
      if (funding && funding.contributedCrowns < funding.targetCrowns) {
        progress.funding[initiative.id] = { ...funding, targetCrowns: initiative.targetCrowns };
      }
    }
  }
  for (const initiative of factionInitiatives(factionId)) {
    progress.funding[initiative.id] ??= {
      targetCrowns: initiative.targetCrowns, contributedCrowns: 0,
    };
  }
  if (Object.values(progress.funding).some((entry) =>
    !entry || typeof entry !== 'object' ||
    !Number.isSafeInteger(entry.targetCrowns) || entry.targetCrowns <= 0 ||
    !Number.isSafeInteger(entry.contributedCrowns) || entry.contributedCrowns < 0 ||
    entry.contributedCrowns > entry.targetCrowns)) {
    throw new Error('Faction progress is invalid.');
  }
  return progress;
}

export function initiativeCompleted(progress: FactionProgress, id: string): boolean {
  const funding = progress.funding[id];
  return !!funding && funding.contributedCrowns >= funding.targetCrowns;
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
      if (area.unlockProjectId && !initiativeCompleted(progress, area.unlockProjectId)) {
        missing.push('Faction route project');
      }
      if (area.requiredBossClearId &&
        !profile.bossClears[progress.factionId]?.includes(area.requiredBossClearId)) {
        missing.push('Defeat the Frontier boss');
      }
      return { area, available: missing.length === 0, missing };
    });
}
