export const PROGRESSION_PROFILE_SCHEMA_VERSION = 1;

export interface ProgressionProfile {
  schemaVersion: number;
  revision: number;
  resources: {
    supplies: number;
  };
}

export function createProgressionProfile(): ProgressionProfile {
  return {
    schemaVersion: PROGRESSION_PROFILE_SCHEMA_VERSION,
    revision: 0,
    resources: { supplies: 0 },
  };
}

export function assertProgressionProfile(
  profile: ProgressionProfile
): void {
  if (profile.schemaVersion !== PROGRESSION_PROFILE_SCHEMA_VERSION) {
    throw new Error('Unsupported progression profile version.');
  }
  if (!Number.isInteger(profile.revision) || profile.revision < 0) {
    throw new Error('Progression profile revision is invalid.');
  }
  if (
    !Number.isInteger(profile.resources.supplies) ||
    profile.resources.supplies < 0
  ) {
    throw new Error('Supply balance is invalid.');
  }
}
