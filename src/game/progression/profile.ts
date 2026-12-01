export const PROGRESSION_PROFILE_SCHEMA_VERSION = 2;

export interface ProgressionProfile {
  schemaVersion: number;
  revision: number;
  squadLevel: number;
  resources: {
    crowns: number;
  };
}

export function createProgressionProfile(): ProgressionProfile {
  return {
    schemaVersion: PROGRESSION_PROFILE_SCHEMA_VERSION,
    revision: 0,
    squadLevel: 1,
    resources: { crowns: 0 },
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
    !Number.isInteger(profile.squadLevel) ||
    profile.squadLevel < 1
  ) {
    throw new Error('Squad level is invalid.');
  }
  if (
    !Number.isInteger(profile.resources.crowns) ||
    profile.resources.crowns < 0
  ) {
    throw new Error('Crown balance is invalid.');
  }
}

export function migrateProgressionProfile(
  value: unknown,
  legacySquadLevel = 1
): ProgressionProfile {
  if (!value || typeof value !== 'object') {
    throw new Error('Progression profile is invalid.');
  }
  const stored = value as ProgressionProfile & {
    schemaVersion: number;
    resources: { supplies?: number; crowns?: number };
  };
  const migrated = stored.schemaVersion === 1
    ? {
        ...stored,
        schemaVersion: PROGRESSION_PROFILE_SCHEMA_VERSION,
        squadLevel: Math.max(1, legacySquadLevel),
        resources: { crowns: stored.resources.supplies ?? 0 },
      }
    : stored;
  assertProgressionProfile(migrated);
  return migrated;
}
