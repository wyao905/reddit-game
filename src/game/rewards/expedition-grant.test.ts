import { describe, expect, it } from 'vitest';
import { prototypeEventRegistry } from '../expedition/events/registry.js';
import { createPrototypeExpeditionSession } from '../expedition/session.js';
import { createProgressionProfile } from '../progression/profile.js';
import {
  grantExpeditionRewards,
  markEquipmentRewardsResolved,
} from './expedition-grant.js';

describe('grantExpeditionRewards', () => {
  it('marks a completed expedition and applies its Crowns once', () => {
    const expedition = createPrototypeExpeditionSession(
      1,
      prototypeEventRegistry
    );
    expedition.phase = 'complete';
    expedition.status = 'success';

    const first = grantExpeditionRewards(
      expedition,
      createProgressionProfile()
    );
    const second = grantExpeditionRewards(
      first.expedition,
      first.progression
    );

    expect(first.granted).toBe(true);
    expect(first.expedition.rewardsGranted).toBe(true);
    expect(first.progression.resources.crowns).toBe(100);
    expect(second.granted).toBe(false);
    expect(second.progression.resources.crowns).toBe(100);
  });

  it('applies reduced failure Crowns', () => {
    const expedition = createPrototypeExpeditionSession(
      1,
      prototypeEventRegistry
    );
    expedition.phase = 'complete';
    expedition.status = 'failure';
    expedition.bonusCrowns = 25;

    const result = grantExpeditionRewards(
      expedition,
      createProgressionProfile()
    );

    expect(result.progression.resources.crowns).toBe(20);
  });

  it('stores equipment as pending without granting it to progression', () => {
    const expedition = createPrototypeExpeditionSession(
      1,
      prototypeEventRegistry
    );
    expedition.phase = 'complete';
    expedition.status = 'success';
    const reward = {
      instanceId: 'reward-1',
      definitionId: 'copper-short-sword',
    };

    const result = grantExpeditionRewards(
      expedition,
      createProgressionProfile(),
      [reward]
    );
    expect(result.expedition.pendingEquipmentRewards).toEqual([reward]);
    expect(markEquipmentRewardsResolved(result.expedition)
      .pendingEquipmentRewards).toEqual([]);
    expect(markEquipmentRewardsResolved(result.expedition)
      .resultsAcknowledged).toBe(true);
  });
});
