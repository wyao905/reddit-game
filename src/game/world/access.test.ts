import { describe, expect, it } from 'vitest';
import { chooseFaction, createProgressionProfile } from '../progression/profile.js';
import { createFactionProgress, listFactionAreas } from './access.js';

describe('faction area access', () => {
  it('requires both the shared project and personal boss clear', () => {
    const profile = chooseFaction(createProgressionProfile(), 'argent-vanguard');
    const progress = createFactionProgress('argent-vanguard');
    const initial = listFactionAreas(profile, progress);
    expect(initial.map(({ area }) => area.id)).toEqual(['argent-frontier', 'hollowroot-pass']);
    expect(initial[0]?.available).toBe(true);
    expect(initial[1]).toMatchObject({ available: false, missing: ['Faction route project', 'Defeat the Frontier boss'] });

    progress.funding['stone-bridge']!.contributedCrowns = 250_000;
    expect(listFactionAreas(profile, progress)[1]?.available).toBe(false);
    profile.bossClears['argent-vanguard'] = ['argent-frontier'];
    expect(listFactionAreas(profile, progress)[1]?.available).toBe(true);
  });

  it('keeps personal boss clears separated by faction', () => {
    const profile = chooseFaction(createProgressionProfile(), 'ironborne');
    profile.bossClears.ironborne = ['ironborne-frontier'];
    const switched = chooseFaction(profile, 'aether-corps', true);
    const progress = createFactionProgress('aether-corps');
    progress.funding['ice-block']!.contributedCrowns = 250_000;
    expect(listFactionAreas(switched, progress)[1]?.available).toBe(false);
    expect(switched.bossClears.ironborne).toEqual(['ironborne-frontier']);
  });
});
