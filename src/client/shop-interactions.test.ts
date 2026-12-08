import { describe, expect, it } from 'vitest';
import { reorderShopInventory } from './shop-interactions.js';

describe('shop inventory placement', () => {
  it('moves the selected instance to the chosen slot and shifts the others', () => {
    expect(reorderShopInventory(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(reorderShopInventory(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(reorderShopInventory(['a', 'b', 'c'], 'b', 59)).toEqual(['a', 'c', 'b']);
  });
});
