import { describe, expect, it } from 'vitest';
import { createProgressionProfile } from '../progression/profile.js';
import { applyRewardGrants } from './grant.js';

describe('applyRewardGrants', () => {
  it('adds Crowns and increments the profile revision', () => {
    const current = createProgressionProfile();
    const updated = applyRewardGrants(
      { progression: current },
      [{ type: 'resource', resourceId: 'crowns', amount: 100 }]
    );

    expect(updated.progression.resources.crowns).toBe(100);
    expect(updated.progression.revision).toBe(1);
    expect(current.resources.crowns).toBe(0);
  });

  it('grants crowns and XP in one profile revision', () => {
    const current = createProgressionProfile();
    const updated = applyRewardGrants({ progression: current }, [
      { type: 'resource', resourceId: 'crowns', amount: 20 },
      { type: 'experience', amount: 230 },
    ]);
    expect(updated.progression).toMatchObject({
      revision: 1, squadLevel: 3, experienceIntoLevel: 10,
      resources: { crowns: 20 },
    });
    expect(updated.experienceApplied).toBe(230);
    expect(current.squadLevel).toBe(1);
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
        [{ type: 'resource', resourceId: 'crowns', amount: 0 }]
      )
    ).toThrow('Resource reward amount must be a positive integer.');
  });
});
