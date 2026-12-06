export function destinationAfterPlay(
  expedition?: { stage: { kind: string }; resultsAcknowledged: boolean }
): 'expedition' | 'menu' {
  if (expedition && (expedition.stage.kind !== 'complete' || !expedition.resultsAcknowledged)) {
    return 'expedition';
  }
  return 'menu';
}

export function destinationAfterResults(): 'menu' {
  return 'menu';
}
