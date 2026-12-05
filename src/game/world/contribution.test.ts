import { describe, expect, it } from 'vitest';
import { chooseFaction, createProgressionProfile } from '../progression/profile.js';
import { createFactionProgress, initiativeCompleted, listFactionAreas,
  migrateFactionProgress } from './access.js';
import { contributeToFaction } from './contribution.js';

function player(crowns: number) {
  const profile = chooseFaction(createProgressionProfile(), 'argent-vanguard');
  profile.resources.crowns = crowns;
  return profile;
}

describe('faction contributions', () => {
  it('deducts from one player, credits shared progress, and ignores a retry', () => {
    const first = contributeToFaction(player(300), createFactionProgress('argent-vanguard'), {
      initiativeId: 'stone-bridge', requestedCrowns: 200, requestId: 'donation-1',
    });
    expect(first).toMatchObject({ chargedCrowns: 200, duplicate: false,
      profile: { resources: { crowns: 100 }, contributedCrowns: { 'argent-vanguard:stone-bridge': 200 } },
      progress: { funding: { 'stone-bridge': { contributedCrowns: 200, targetCrowns: 500 } } },
    });
    const retry = contributeToFaction(first.profile, first.progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 200, requestId: 'donation-1',
    });
    expect(retry).toMatchObject({ chargedCrowns: 200, duplicate: true });
    expect(retry.profile).toBe(first.profile);
    expect(retry.progress).toBe(first.progress);
  });

  it('lets multiple players fund one project and caps the last charge', () => {
    const first = contributeToFaction(player(450), createFactionProgress('argent-vanguard'), {
      initiativeId: 'stone-bridge', requestedCrowns: 450, requestId: 'first',
    });
    const second = contributeToFaction(player(100), first.progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 100, requestId: 'second',
    });
    expect(second.chargedCrowns).toBe(50);
    expect(second.profile.resources.crowns).toBe(50);
    expect(second.profile.contributedCrowns['argent-vanguard:stone-bridge']).toBe(50);
    expect(initiativeCompleted(second.progress, 'stone-bridge')).toBe(true);
    const withBossClear = second.profile;
    withBossClear.bossClears['argent-vanguard'] = ['argent-frontier'];
    expect(listFactionAreas(withBossClear, second.progress)[1]?.available).toBe(true);
  });

  it('rejects unaffordable, completed, or other-faction work', () => {
    const progress = createFactionProgress('argent-vanguard');
    expect(() => contributeToFaction(player(10), progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 100, requestId: 'low',
    })).toThrow('Not enough Crowns');
    expect(() => contributeToFaction(player(100), progress, {
      initiativeId: 'ice-block', requestedCrowns: 10, requestId: 'wrong',
    })).toThrow('your faction');
    progress.funding['stone-bridge']!.contributedCrowns = 500;
    expect(() => contributeToFaction(player(100), progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 10, requestId: 'late',
    })).toThrow('complete');
  });

  it('preserves legacy completed projects as fully funded', () => {
    const migrated = migrateFactionProgress({ factionId: 'argent-vanguard',
      completedProjectIds: ['stone-bridge'] }, 'argent-vanguard');
    expect(migrated.funding['stone-bridge']).toEqual({ targetCrowns: 500, contributedCrowns: 500 });
  });
});
