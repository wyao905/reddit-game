import { describe, expect, it } from 'vitest';
import { createProgressionProfile } from '../progression/profile.js';
import { createFactionProgress, initiativeCompleted, listFactionAreas,
  migrateFactionProgress } from './access.js';
import { contributeToFaction } from './contribution.js';

function player(crowns: number) {
  const profile = createProgressionProfile();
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
      progress: { funding: { 'stone-bridge': { contributedCrowns: 200, targetCrowns: 2100 } } },
    });
    const retry = contributeToFaction(first.profile, first.progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 200, requestId: 'donation-1',
    });
    expect(retry).toMatchObject({ chargedCrowns: 200, duplicate: true });
    expect(retry.profile).toBe(first.profile);
    expect(retry.progress).toBe(first.progress);
  });

  it('caps the last charge on a personal project', () => {
    const first = contributeToFaction(player(2050), createFactionProgress('argent-vanguard'), {
      initiativeId: 'stone-bridge', requestedCrowns: 2050, requestId: 'first',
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
    })).toThrow('settlement project');
    progress.funding['stone-bridge']!.contributedCrowns = 2100;
    expect(() => contributeToFaction(player(100), progress, {
      initiativeId: 'stone-bridge', requestedCrowns: 10, requestId: 'late',
    })).toThrow('complete');
  });

  it('reprices legacy completed projects without erasing their funding', () => {
    const migrated = migrateFactionProgress({ factionId: 'argent-vanguard',
      completedProjectIds: ['stone-bridge'] }, 'argent-vanguard');
    expect(migrated.funding['stone-bridge']).toEqual({ targetCrowns: 2100, contributedCrowns: 500 });
  });

  it('reprices unfinished routes without erasing donations and adds the Vault', () => {
    const migrated = migrateFactionProgress({ schemaVersion: 2, factionId: 'argent-vanguard',
      funding: { 'stone-bridge': { targetCrowns: 500, contributedCrowns: 200 } } }, 'argent-vanguard');
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.funding['stone-bridge']).toEqual({ targetCrowns: 2100, contributedCrowns: 200 });
    expect(migrated.funding.vault).toEqual({ targetCrowns: 1500, contributedCrowns: 0 });
  });

  it('temporarily closes a completed old route until its new target is funded', () => {
    const migrated = migrateFactionProgress({ schemaVersion: 2, factionId: 'argent-vanguard',
      funding: { 'stone-bridge': { targetCrowns: 500, contributedCrowns: 500 },
        'weaponsmith-1': { targetCrowns: 200, contributedCrowns: 200 } } }, 'argent-vanguard');
    expect(migrated.funding['stone-bridge']).toEqual({ targetCrowns: 2100, contributedCrowns: 500 });
    expect(initiativeCompleted(migrated, 'stone-bridge')).toBe(false);
    expect(migrated.funding['weaponsmith-1']).toEqual({ targetCrowns: 1200, contributedCrowns: 200 });
    expect(initiativeCompleted(migrated, 'weaponsmith-1')).toBe(false);
  });

  it('accepts Vault funding without unlocking it before the target is reached', () => {
    const result = contributeToFaction(player(100), createFactionProgress('argent-vanguard'), {
      initiativeId: 'vault', requestedCrowns: 100, requestId: 'vault-1',
    });
    expect(result.progress.funding.vault).toEqual({ targetCrowns: 1500, contributedCrowns: 100 });
    expect(result.profile.contributedCrowns['argent-vanguard:vault']).toBe(100);
    expect(initiativeCompleted(result.progress, 'vault')).toBe(false);
  });
});
