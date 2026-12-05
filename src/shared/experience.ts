export interface ExperienceResult {
  earned: number;
  applied: number;
  levelBefore: number;
  /** Absent on results saved before the progress-bar update. */
  experienceBefore?: number;
  levelAfter: number;
  experienceIntoLevel: number;
  experienceToNextLevel: number | null;
}

export const MAX_SQUAD_LEVEL = 30;

export function experienceToNextLevel(level: number): number | null {
  if (!Number.isInteger(level) || level < 1 || level > MAX_SQUAD_LEVEL) {
    throw new Error('Squad level is invalid.');
  }
  if (level === MAX_SQUAD_LEVEL) return null;
  let cost = 100;
  for (let currentLevel = 1; currentLevel < level; currentLevel += 1) {
    cost = Math.ceil(cost * 1.2);
  }
  return cost;
}
