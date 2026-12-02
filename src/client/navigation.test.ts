import { describe, expect, it } from 'vitest';
import { destinationAfterPlay, destinationAfterResults } from './navigation.js';

describe('game entry', () => {
  it('sends a new player to faction choice and a returning player to the menu', () => {
    expect(destinationAfterPlay(false)).toBe('faction');
    expect(destinationAfterPlay(true)).toBe('menu');
  });

  it('resumes active expeditions and unacknowledged results before the menu', () => {
    expect(destinationAfterPlay(false, {
      stage: { kind: 'combat' }, resultsAcknowledged: false,
    })).toBe('expedition');
    expect(destinationAfterPlay(true, {
      stage: { kind: 'complete' }, resultsAcknowledged: false,
    })).toBe('expedition');
    expect(destinationAfterPlay(true, {
      stage: { kind: 'complete' }, resultsAcknowledged: true,
    })).toBe('menu');
  });

  it('returns legacy players to faction choice after their results are closed', () => {
    expect(destinationAfterResults(false)).toBe('faction');
  });
});
