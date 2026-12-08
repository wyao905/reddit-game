export function reorderShopInventory(ids: readonly string[], sourceId: string, targetIndex: number): string[] {
  const from = ids.indexOf(sourceId);
  if (from < 0 || !Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= 60) {
    throw new Error('Choose an inventory item and slot.');
  }
  const reordered = [...ids];
  reordered.splice(from, 1);
  reordered.splice(Math.min(targetIndex, reordered.length), 0, sourceId);
  return reordered;
}
