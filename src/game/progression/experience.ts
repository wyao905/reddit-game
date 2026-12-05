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
