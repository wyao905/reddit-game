import {
  getExpeditionRewardBundle,
  type ExpeditionSession,
} from '../expedition/session.js';
import type { ProgressionProfile } from '../progression/profile.js';
import { applyRewardGrants } from './grant.js';

export interface ExpeditionRewardResult {
  expedition: ExpeditionSession;
  progression: ProgressionProfile;
  granted: boolean;
}

export function grantExpeditionRewards(
  expedition: ExpeditionSession,
  progression: ProgressionProfile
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
    expedition: { ...expedition, rewardsGranted: true },
    progression: updated.progression,
    granted: true,
  };
}
