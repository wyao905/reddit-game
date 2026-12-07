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
  area.unlockProjectId && area.unlockProjectName
    ? [{
        id: area.unlockProjectId,
        factionId: area.factionId,
        kind: 'route' as const,
        name: area.unlockProjectName,
        description: `Open the route to ${area.name}.`,
        targetCrowns: 2100,
      }]
    : []
);

export function factionInitiatives(factionId: FactionId): FactionInitiative[] {
  return [
    ...routeInitiatives.filter((initiative) => initiative.factionId === factionId),
    { id: 'vault', factionId, kind: 'building', name: 'Vault',
      description: 'Store equipment outside your squad inventory.',
      targetCrowns: 1500 },
    { id: 'marketplace', factionId, kind: 'building', name: 'Marketplace',
      description: 'Sell equipment for Crowns.', targetCrowns: 1500 },
    { id: 'archive', factionId, kind: 'building', name: 'Archive',
      description: 'Unlock rare finds and the Discoveries collection.', targetCrowns: 1200 },
    ...(['armourer', 'tailor', 'weaponsmith', 'spellforge'] as const).flatMap((name) =>
      ([1200, 1500, 1800] as const).map((targetCrowns, index) => ({
        id: `${name}-${index + 1}`, factionId, kind: 'building' as const,
        name: `${name[0]!.toUpperCase()}${name.slice(1)} Lv. ${index + 1}`,
        description: index === 0 ? 'Open the shop and grant +1 to its matching stat for every squad member.'
          : 'Grant another +1 to its matching stat for every squad member.',
        targetCrowns,
      }))),
  ];
}

export function getFactionInitiative(factionId: FactionId, id: string): FactionInitiative {
  const initiative = factionInitiatives(factionId).find((entry) => entry.id === id);
  if (!initiative) throw new Error('Choose a settlement project.');
  return initiative;
}
