import { experienceToNextLevel, MAX_SQUAD_LEVEL } from '../../shared/experience.js';

export { experienceToNextLevel, MAX_SQUAD_LEVEL };

export function applyEarnedExperience(
  currentLevel: number,
  currentExperience: number,
  earned: number
): { level: number; experience: number; applied: number } {
  const firstCost = experienceToNextLevel(currentLevel);
  if (!Number.isInteger(currentExperience) || currentExperience < 0 ||
    (firstCost === null ? currentExperience !== 0 : currentExperience >= firstCost) ||
    !Number.isSafeInteger(earned) || earned < 0) {
    throw new Error('Squad experience is invalid.');
  }
  let level = currentLevel;
  let experience = currentExperience;
  let remaining = earned;
  while (remaining > 0 && level < MAX_SQUAD_LEVEL) {
    const cost = experienceToNextLevel(level)!;
    const gained = Math.min(remaining, cost - experience);
    experience += gained;
    remaining -= gained;
    if (experience === cost) {
      level += 1;
      experience = 0;
    }
  }
  return { level, experience, applied: earned - remaining };
}
