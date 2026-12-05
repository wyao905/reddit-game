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
        targetCrowns: 250_000,
      }]
    : []
);

export function factionInitiatives(factionId: FactionId): FactionInitiative[] {
  return [
    ...routeInitiatives.filter((initiative) => initiative.factionId === factionId),
    { id: 'vault', factionId, kind: 'building', name: 'Vault',
      description: 'Unlock personal equipment storage for every faction member.',
      targetCrowns: 500_000 },
  ];
}

export function getFactionInitiative(factionId: FactionId, id: string): FactionInitiative {
  const initiative = factionInitiatives(factionId).find((entry) => entry.id === id);
  if (!initiative) throw new Error('Choose a faction work.');
  return initiative;
}
