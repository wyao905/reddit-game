import { describe, expect, it } from 'vitest';
import { createProgressionProfile } from './profile.js';
import { currentUtcDay, DAILY_SUCCESS_LIMIT, recordSuccessfulExpedition,
  remainingDailyExpeditions } from './daily-expeditions.js';

describe('daily successful expeditions', () => {
  it('counts five victories, rejects a sixth, and resets at UTC midnight', () => {
    let profile = createProgressionProfile();
    const day = '2026-12-07';
    for (let index = 0; index < DAILY_SUCCESS_LIMIT; index += 1) {
      profile = recordSuccessfulExpedition(profile, day);
    }
    expect(remainingDailyExpeditions(profile, day)).toBe(0);
    expect(() => recordSuccessfulExpedition(profile, day)).toThrow('No expeditions remain today');
    expect(remainingDailyExpeditions(profile, '2026-12-08')).toBe(5);
    expect(recordSuccessfulExpedition(profile, '2026-12-08').dailyExpeditions).toEqual({
      utcDate: '2026-12-08', successes: 1,
    });
    expect(currentUtcDay(new Date('2026-12-07T23:59:59Z'))).toBe(day);
    expect(currentUtcDay(new Date('2026-12-08T00:00:00Z'))).toBe('2026-12-08');
  });
});
