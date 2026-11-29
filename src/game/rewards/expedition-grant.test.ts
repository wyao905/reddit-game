import { describe, expect, it } from 'vitest';
import { prototypeEventRegistry } from '../expedition/events/registry.js';
import { createPrototypeExpeditionSession } from '../expedition/session.js';
import { createProgressionProfile } from '../progression/profile.js';
import { grantExpeditionRewards } from './expedition-grant.js';

describe('grantExpeditionRewards', () => {
  it('marks a completed expedition and applies its supplies once', () => {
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
    expect(first.progression.resources.supplies).toBe(100);
    expect(second.granted).toBe(false);
    expect(second.progression.resources.supplies).toBe(100);
  });

  it('applies reduced failure supplies', () => {
    const expedition = createPrototypeExpeditionSession(
      1,
      prototypeEventRegistry
    );
    expedition.phase = 'complete';
    expedition.status = 'failure';
    expedition.bonusSupplies = 25;

    const result = grantExpeditionRewards(
      expedition,
      createProgressionProfile()
    );

    expect(result.progression.resources.supplies).toBe(20);
  });
});
