import { describe, expect, it } from 'vitest';
import { createProgressionProfile } from '../progression/profile.js';
import { applyRewardGrants } from './grant.js';

describe('applyRewardGrants', () => {
  it('adds supplies and increments the profile revision', () => {
    const current = createProgressionProfile();
    const updated = applyRewardGrants(
      { progression: current },
      [{ type: 'resource', resourceId: 'supplies', amount: 100 }]
    );

    expect(updated.progression.resources.supplies).toBe(100);
    expect(updated.progression.revision).toBe(1);
    expect(current.resources.supplies).toBe(0);
  });

  it('rejects reward types whose ownership model is not implemented', () => {
    expect(() =>
      applyRewardGrants(
        { progression: createProgressionProfile() },
        [{ type: 'equipment', definitionId: 'copper-longsword' }]
      )
    ).toThrow('Reward type "equipment" is not implemented yet.');
  });

  it('rejects invalid resource quantities', () => {
    expect(() =>
      applyRewardGrants(
        { progression: createProgressionProfile() },
        [{ type: 'resource', resourceId: 'supplies', amount: 0 }]
      )
    ).toThrow('Resource reward amount must be a positive integer.');
  });
});
