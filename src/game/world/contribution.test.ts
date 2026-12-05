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
      progress: { funding: { 'stone-bridge': { contributedCrowns: 200, targetCrowns: 250_000 } } },
    });
    const retry = contributeToFaction(first.profile, first.progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 200, requestId: 'donation-1',
    });
    expect(retry).toMatchObject({ chargedCrowns: 200, duplicate: true });
    expect(retry.profile).toBe(first.profile);
    expect(retry.progress).toBe(first.progress);
  });

  it('lets multiple players fund one project and caps the last charge', () => {
    const first = contributeToFaction(player(249_950), createFactionProgress('argent-vanguard'), {
      initiativeId: 'stone-bridge', requestedCrowns: 249_950, requestId: 'first',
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
    })).toThrow('faction work');
    progress.funding['stone-bridge']!.contributedCrowns = 250_000;
    expect(() => contributeToFaction(player(100), progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 10, requestId: 'late',
    })).toThrow('complete');
  });

  it('preserves legacy completed projects as fully funded', () => {
    const migrated = migrateFactionProgress({ factionId: 'argent-vanguard',
      completedProjectIds: ['stone-bridge'] }, 'argent-vanguard');
    expect(migrated.funding['stone-bridge']).toEqual({ targetCrowns: 500, contributedCrowns: 500 });
  });

  it('reprices unfinished routes without erasing donations and adds the Vault', () => {
    const migrated = migrateFactionProgress({ schemaVersion: 2, factionId: 'argent-vanguard',
      funding: { 'stone-bridge': { targetCrowns: 500, contributedCrowns: 200 } } }, 'argent-vanguard');
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.funding['stone-bridge']).toEqual({ targetCrowns: 250_000, contributedCrowns: 200 });
    expect(migrated.funding.vault).toEqual({ targetCrowns: 500_000, contributedCrowns: 0 });
  });

  it('keeps a completed old route open at its original target', () => {
    const migrated = migrateFactionProgress({ schemaVersion: 2, factionId: 'argent-vanguard',
      funding: { 'stone-bridge': { targetCrowns: 500, contributedCrowns: 500 } } }, 'argent-vanguard');
    expect(migrated.funding['stone-bridge']).toEqual({ targetCrowns: 500, contributedCrowns: 500 });
    expect(initiativeCompleted(migrated, 'stone-bridge')).toBe(true);
  });

  it('accepts Vault funding without unlocking it before the target is reached', () => {
    const result = contributeToFaction(player(100), createFactionProgress('argent-vanguard'), {
      initiativeId: 'vault', requestedCrowns: 100, requestId: 'vault-1',
    });
    expect(result.progress.funding.vault).toEqual({ targetCrowns: 500_000, contributedCrowns: 100 });
    expect(result.profile.contributedCrowns['argent-vanguard:vault']).toBe(100);
    expect(initiativeCompleted(result.progress, 'vault')).toBe(false);
  });
});
