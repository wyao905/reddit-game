import { describe, expect, it } from 'vitest';
import { destinationAfterPlay, destinationAfterResults } from './navigation.js';

describe('game entry', () => {
  it('sends all players to the menu', () => {
    expect(destinationAfterPlay()).toBe('menu');
  });

  it('resumes active expeditions and unacknowledged results before the menu', () => {
    expect(destinationAfterPlay({
      stage: { kind: 'combat' }, resultsAcknowledged: false,
    })).toBe('expedition');
    expect(destinationAfterPlay({
      stage: { kind: 'complete' }, resultsAcknowledged: false,
    })).toBe('expedition');
    expect(destinationAfterPlay({
      stage: { kind: 'complete' }, resultsAcknowledged: true,
    })).toBe('menu');
  });

  it('returns all players to the menu after results close', () => {
    expect(destinationAfterResults()).toBe('menu');
  });
});
