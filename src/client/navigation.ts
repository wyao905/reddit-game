export function destinationAfterPlay(
  factionSelected: boolean,
  expedition?: { stage: { kind: string }; resultsAcknowledged: boolean }
): 'expedition' | 'faction' | 'menu' {
  if (expedition && (expedition.stage.kind !== 'complete' || !expedition.resultsAcknowledged)) {
    return 'expedition';
  }
  return destinationAfterResults(factionSelected);
}

export function destinationAfterResults(factionSelected: boolean): 'faction' | 'menu' {
  return factionSelected ? 'menu' : 'faction';
}
