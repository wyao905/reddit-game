import {
  assertProgressionProfile,
  type ProgressionProfile,
} from '../progression/profile.js';
import { applyEarnedExperience } from '../progression/experience.js';
import type { RewardGrant } from './types.js';

export interface RewardState {
  progression: ProgressionProfile;
}

export interface AppliedRewardState extends RewardState {
  experienceApplied: number;
}

export function applyRewardGrants(
  current: RewardState,
  grants: readonly RewardGrant[]
): AppliedRewardState {
  assertProgressionProfile(current.progression);
  const progression: ProgressionProfile = {
    ...current.progression,
    resources: { ...current.progression.resources },
  };
  let experienceApplied = 0;

  for (const grant of grants) {
    if (grant.type === 'resource') {
      assertPositiveInteger(grant.amount, 'Resource reward amount');
      progression.resources[grant.resourceId] += grant.amount;
      continue;
    }

    if (grant.type === 'experience') {
      if (!Number.isSafeInteger(grant.amount) || grant.amount < 0) {
        throw new Error('Experience reward amount must be a nonnegative integer.');
      }
      const updated = applyEarnedExperience(
        progression.squadLevel, progression.experienceIntoLevel, grant.amount
      );
      progression.squadLevel = updated.level;
      progression.experienceIntoLevel = updated.experience;
      experienceApplied += updated.applied;
      continue;
    }

    throw new Error(`Reward type "${grant.type}" is not implemented yet.`);
  }

  progression.revision += 1;
  return { progression, experienceApplied };
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
}
