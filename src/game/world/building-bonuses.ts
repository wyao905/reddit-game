import { initiativeCompleted, type FactionProgress } from './access.js';

export type BuildingBonuses = { attack: number; defense: number; magic: number; resistance: number };

export function buildingBonuses(progress?: FactionProgress): BuildingBonuses {
  const level = (name: string) => progress
    ? [1, 2, 3].filter((number) => initiativeCompleted(progress, `${name}-${number}`)).length : 0;
  return { attack: level('weaponsmith'), defense: level('armourer'),
    magic: level('spellforge'), resistance: level('tailor') };
}
