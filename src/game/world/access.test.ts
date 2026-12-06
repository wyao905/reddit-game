import { describe, expect, it } from 'vitest';
import { createProgressionProfile } from '../progression/profile.js';
import { createFactionProgress, listFactionAreas } from './access.js';

describe('faction area access', () => {
  it('requires both the personal route and boss clear', () => {
    const profile = createProgressionProfile();
    const progress = createFactionProgress('argent-vanguard');
    const initial = listFactionAreas(profile, progress);
    expect(initial.map(({ area }) => area.id)).toEqual(['argent-frontier', 'hollowroot-pass']);
    expect(initial[0]?.available).toBe(true);
    expect(initial[1]).toMatchObject({ available: false, missing: ['Build the route', 'Defeat the Frontier boss'] });

    progress.funding['stone-bridge']!.contributedCrowns = 600;
    expect(listFactionAreas(profile, progress)[1]?.available).toBe(false);
    profile.bossClears['argent-vanguard'] = ['argent-frontier'];
    expect(listFactionAreas(profile, progress)[1]?.available).toBe(true);
  });

});
