import { describe, expect, it } from 'vitest';
import { applyEarnedExperience, experienceToNextLevel } from './experience.js';

describe('squad experience', () => {
  it('grows the next level cost by 1.2 and rounds up to whole XP', () => {
    expect([1, 2, 3, 4, 5, 6].map(experienceToNextLevel)).toEqual([100, 120, 144, 173, 208, 250]);
  });

  it('carries excess XP across multiple levels', () => {
    expect(applyEarnedExperience(1, 90, 140)).toEqual({ level: 3, experience: 10, applied: 140 });
  });

  it('discards extra XP when reaching level 30', () => {
    const cost = experienceToNextLevel(29)!;
    expect(applyEarnedExperience(29, cost - 5, 100)).toEqual({
      level: 30, experience: 0, applied: 5,
    });
    expect(applyEarnedExperience(30, 0, 100)).toEqual({
      level: 30, experience: 0, applied: 0,
    });
    expect(experienceToNextLevel(30)).toBeNull();
  });
});
