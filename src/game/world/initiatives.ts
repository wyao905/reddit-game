import { areas, type FactionId } from './areas.js';

export interface FactionInitiative {
  id: string;
  factionId: FactionId;
  kind: 'route' | 'building';
  name: string;
  description: string;
  targetCrowns: number;
}

const routeInitiatives: FactionInitiative[] = areas.flatMap((area) =>
  'unlockProjectName' in area
    ? [{
        id: area.unlockProjectId,
        factionId: area.factionId,
        kind: 'route' as const,
        name: area.unlockProjectName,
        description: `Open the route to ${area.name}.`,
        targetCrowns: 500,
      }]
    : []
);

export function factionInitiatives(factionId: FactionId): FactionInitiative[] {
  return routeInitiatives.filter((initiative) => initiative.factionId === factionId);
}

export function getFactionInitiative(factionId: FactionId, id: string): FactionInitiative {
  const initiative = factionInitiatives(factionId).find((entry) => entry.id === id);
  if (!initiative) throw new Error('Choose a project from your faction.');
  return initiative;
}
