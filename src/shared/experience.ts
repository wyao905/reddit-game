export interface ExperienceResult {
  earned: number;
  applied: number;
  levelBefore: number;
  levelAfter: number;
  experienceIntoLevel: number;
  experienceToNextLevel: number | null;
}
