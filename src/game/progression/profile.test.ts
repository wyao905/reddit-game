import { describe, expect, it } from 'vitest';
import {
  createProgressionProfile,
  migrateProgressionProfile,
  chooseFaction,
} from './profile.js';

describe('progression profile', () => {
  it('starts a new squad at level 1 with no Crowns', () => {
    expect(createProgressionProfile()).toMatchObject({
      schemaVersion: 3,
      squadLevel: 1,
      factionChoice: { status: 'unselected' },
      resources: { crowns: 0 },
    });
  });

  it('migrates supplies and derives the legacy squad level', () => {
    expect(migrateProgressionProfile({
      schemaVersion: 1,
      revision: 3,
      resources: { supplies: 240 },
    }, 4)).toEqual({
      schemaVersion: 3,
      revision: 3,
      squadLevel: 4,
      factionChoice: { status: 'unselected' },
      bossClears: {},
      resources: { crowns: 240 },
    });
  });

  it('keeps a regular faction choice permanent and preserves progression', () => {
    const initial = { ...createProgressionProfile(), resources: { crowns: 80 } };
    const chosen = chooseFaction(initial, 'ironborne');
    expect(chosen).toMatchObject({
      factionChoice: { status: 'selected', factionId: 'ironborne' },
      resources: { crowns: 80 },
      revision: 1,
    });
    expect(() => chooseFaction(chosen, 'aether-corps')).toThrow('already been chosen');
    expect(chooseFaction(chosen, 'aether-corps', true).resources.crowns).toBe(80);
  });

  it('rejects a damaged selected faction instead of treating it as new', () => {
    const damaged = { ...createProgressionProfile(), factionChoice: { status: 'selected' } };
    expect(() => migrateProgressionProfile(damaged)).toThrow('Faction choice is damaged');
  });
});
