import type { ProgressionProfile } from './profile.js';

export const DAILY_SUCCESS_LIMIT = 5;

export function currentUtcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function remainingDailyExpeditions(profile: ProgressionProfile, day: string): number {
  return DAILY_SUCCESS_LIMIT - (profile.dailyExpeditions.utcDate === day ? profile.dailyExpeditions.successes : 0);
}

export function recordSuccessfulExpedition(profile: ProgressionProfile, day: string): ProgressionProfile {
  const remaining = remainingDailyExpeditions(profile, day);
  if (remaining <= 0) throw new Error('No expeditions remain today. Try again after 00:00 UTC.');
  return { ...profile, dailyExpeditions: { utcDate: day, successes: DAILY_SUCCESS_LIMIT - remaining + 1 } };
}
