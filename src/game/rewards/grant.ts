import {
  assertProgressionProfile,
  type ProgressionProfile,
} from '../progression/profile.js';
import type { RewardGrant } from './types.js';

export interface RewardState {
  progression: ProgressionProfile;
}

export function applyRewardGrants(
  current: RewardState,
  grants: readonly RewardGrant[]
): RewardState {
  assertProgressionProfile(current.progression);
  const progression: ProgressionProfile = {
    ...current.progression,
    resources: { ...current.progression.resources },
  };

  for (const grant of grants) {
    if (grant.type === 'resource') {
      assertPositiveInteger(grant.amount, 'Resource reward amount');
      progression.resources[grant.resourceId] += grant.amount;
      continue;
    }

    throw new Error(`Reward type "${grant.type}" is not implemented yet.`);
  }

  progression.revision += 1;
  return { progression };
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
}
