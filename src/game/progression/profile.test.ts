import { describe, expect, it } from 'vitest';
import {
  createProgressionProfile,
  migrateProgressionProfile,
} from './profile.js';

describe('progression profile', () => {
  it('starts a new squad at level 1 with no Crowns', () => {
    expect(createProgressionProfile()).toMatchObject({
      schemaVersion: 2,
      squadLevel: 1,
      resources: { crowns: 0 },
    });
  });

  it('migrates supplies and derives the legacy squad level', () => {
    expect(migrateProgressionProfile({
      schemaVersion: 1,
      revision: 3,
      resources: { supplies: 240 },
    }, 4)).toEqual({
      schemaVersion: 2,
      revision: 3,
      squadLevel: 4,
      resources: { crowns: 240 },
    });
  });
});
