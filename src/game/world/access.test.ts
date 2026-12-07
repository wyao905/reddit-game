import { describe, expect, it } from 'vitest';
import { createProgressionProfile } from '../progression/profile.js';
import { bossChallengeState, createFactionProgress, listFactionAreas } from './access.js';
import { getArea, type PlayableArea } from './areas.js';

describe('faction area access', () => {
  it('opens the boss after three normal successes and keeps it replayable after a clear', () => {
    const profile = createProgressionProfile();
    const frontier = getArea('argent-frontier') as PlayableArea;
    expect(bossChallengeState(profile, frontier)).toMatchObject({ victories: 0, unlocked: false });
    profile.areaSuccesses[frontier.id] = 3;
    expect(bossChallengeState(profile, frontier)).toMatchObject({ victories: 3, unlocked: true });
    profile.areaSuccesses[frontier.id] = 0;
    profile.bossClears['argent-vanguard'] = [frontier.id];
    expect(bossChallengeState(profile, frontier)).toMatchObject({ cleared: true, unlocked: true });
  });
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
    expect('planConfig' in listFactionAreas(profile, progress)[1]!.area).toBe(true);
  });

});
