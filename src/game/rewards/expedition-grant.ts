import {
  getExpeditionRewardBundle,
  type AutoExpeditionSession,
} from '../expedition/session.js';
import type { ProgressionProfile } from '../progression/profile.js';
import { applyRewardGrants } from './grant.js';
import type { PendingEquipmentReward } from './pending-equipment.js';
import { experienceToNextLevel } from '../progression/experience.js';

export interface ExpeditionRewardResult {
  expedition: AutoExpeditionSession;
  progression: ProgressionProfile;
  granted: boolean;
}

export function grantExpeditionRewards(
  expedition: AutoExpeditionSession,
  progression: ProgressionProfile,
  equipmentRewards: readonly PendingEquipmentReward[] = []
): ExpeditionRewardResult {
  if (expedition.phase !== 'complete') {
    throw new Error('Expedition rewards cannot be granted before completion.');
  }
  if (expedition.rewardsGranted) {
    return { expedition, progression, granted: false };
  }

  const updated = applyRewardGrants(
    { progression },
    getExpeditionRewardBundle(expedition).grants
  );
  const area = expedition.area;
  const progressionWithMilestone = area && expedition.status === 'success'
    ? expedition.kind === 'boss'
      ? { ...updated.progression, bossClears: {
          ...updated.progression.bossClears,
          [area.factionId]: [...new Set([...(updated.progression.bossClears[area.factionId] ?? []), area.id])],
        } }
      : { ...updated.progression, areaSuccesses: {
          ...updated.progression.areaSuccesses,
          [area.id]: (updated.progression.areaSuccesses[area.id] ?? 0) + 1,
        } }
    : updated.progression;
  return {
    expedition: {
      ...expedition,
      rewardsGranted: true,
      experienceResult: {
        earned: expedition.experienceEarned,
        applied: updated.experienceApplied,
        levelBefore: progression.squadLevel,
        experienceBefore: progression.experienceIntoLevel,
        levelAfter: updated.progression.squadLevel,
        experienceIntoLevel: updated.progression.experienceIntoLevel,
        experienceToNextLevel: experienceToNextLevel(updated.progression.squadLevel),
      },
      pendingEquipmentRewards: equipmentRewards.map((item) => ({ ...item })),
    },
    progression: progressionWithMilestone,
    granted: true,
  };
}

export function markEquipmentRewardsResolved(
  expedition: AutoExpeditionSession
): AutoExpeditionSession {
  if (expedition.phase !== 'complete') {
    throw new Error('Equipment rewards cannot be resolved before completion.');
  }
  if (expedition.pendingEquipmentRewards.length === 0) {
    throw new Error('There are no equipment rewards to resolve.');
  }
  return { ...expedition, pendingEquipmentRewards: [], resultsAcknowledged: true };
}
