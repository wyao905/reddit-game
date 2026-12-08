import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ExperienceProgress, experienceAnimationSegments } from './experience-progress.js';

describe('experience progress animation', () => {
  it('fills each level from the pre-expedition XP through multiple level-ups', () => {
    expect(experienceAnimationSegments({
      earned: 140, applied: 140, levelBefore: 1, experienceBefore: 90,
      levelAfter: 3, experienceIntoLevel: 10, experienceToNextLevel: 144,
    })).toEqual([
      { level: 1, from: 90, to: 100 },
      { level: 2, from: 0, to: 120 },
      { level: 3, from: 0, to: 10 },
    ]);
  });

  it('does not animate older results that lack starting XP or XP discarded at the cap', () => {
    expect(experienceAnimationSegments({
      earned: 20, applied: 20, levelBefore: 1, levelAfter: 1,
      experienceIntoLevel: 20, experienceToNextLevel: 100,
    })).toEqual([]);
    expect(experienceAnimationSegments({
      earned: 20, applied: 0, levelBefore: 30, experienceBefore: 0,
      levelAfter: 30, experienceIntoLevel: 0, experienceToNextLevel: null,
    })).toEqual([]);
  });

  it('fills level 29 before showing the capped result', () => {
    expect(experienceAnimationSegments({
      earned: 100, applied: 5, levelBefore: 29, experienceBefore: 16631,
      levelAfter: 30, experienceIntoLevel: 0, experienceToNextLevel: null,
    })).toEqual([{ level: 29, from: 16631, to: 16636 }]);
  });

  it('shows no next-level label at the cap', () => {
    const markup = renderToStaticMarkup(createElement(ExperienceProgress, { result: {
      earned: 20, applied: 0, levelBefore: 30, experienceBefore: 0,
      levelAfter: 30, experienceIntoLevel: 0, experienceToNextLevel: null,
    } }));
    expect(markup).toContain('Lv. 30');
    expect(markup).not.toContain('Lv. 31');
    expect(markup).toContain('Max level');
  });
});
