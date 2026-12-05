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
    progression: updated.progression,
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
