import type { ProgressionProfile } from '../progression/profile.js';
import { getFactionInitiative } from './initiatives.js';
import type { FactionProgress } from './access.js';

export interface ContributionCommand {
  initiativeId: string;
  requestedCrowns: number;
  requestId: string;
}

export function contributeToFaction(
  profile: ProgressionProfile,
  progress: FactionProgress,
  command: ContributionCommand
): { profile: ProgressionProfile; progress: FactionProgress; chargedCrowns: number; duplicate: boolean } {
  if (profile.factionChoice.status !== 'selected' || profile.factionChoice.factionId !== progress.factionId) {
    throw new Error('Choose your faction first.');
  }
  if (!Number.isSafeInteger(command.requestedCrowns) || command.requestedCrowns <= 0 ||
    typeof command.requestId !== 'string' || command.requestId.length < 1 || command.requestId.length > 80) {
    throw new Error('Choose a positive Crown amount.');
  }
  getFactionInitiative(progress.factionId, command.initiativeId);
  const previous = profile.lastContribution;
  if (previous?.requestId === command.requestId) {
    if (previous.factionId !== progress.factionId || previous.initiativeId !== command.initiativeId ||
      previous.requestedCrowns !== command.requestedCrowns) {
      throw new Error('This contribution request ID was already used.');
    }
    return { profile, progress, chargedCrowns: previous.chargedCrowns, duplicate: true };
  }
  const funded = progress.funding[command.initiativeId];
  if (!funded) throw new Error('Faction project is unavailable.');
  const remaining = funded.targetCrowns - funded.contributedCrowns;
  if (remaining <= 0) throw new Error('This faction work is complete.');
  const chargedCrowns = Math.min(command.requestedCrowns, remaining);
  if (profile.resources.crowns < chargedCrowns) throw new Error('Not enough Crowns.');
  const contributionKey = `${progress.factionId}:${command.initiativeId}`;
  return {
    profile: {
      ...profile,
      revision: profile.revision + 1,
      resources: { ...profile.resources, crowns: profile.resources.crowns - chargedCrowns },
      contributedCrowns: { ...profile.contributedCrowns,
        [contributionKey]: (profile.contributedCrowns[contributionKey] ?? 0) + chargedCrowns },
      lastContribution: { requestId: command.requestId, factionId: progress.factionId,
        initiativeId: command.initiativeId,
        requestedCrowns: command.requestedCrowns, chargedCrowns },
    },
    progress: { ...progress, funding: { ...progress.funding,
      [command.initiativeId]: { ...funded, contributedCrowns: funded.contributedCrowns + chargedCrowns } } },
    chargedCrowns,
    duplicate: false,
  };
}
