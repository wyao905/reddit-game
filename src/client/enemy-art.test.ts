import { expect, it } from 'vitest';
import { enemySpriteUrls } from './enemy-art.js';

it('has distinct sprite sheets for both playable area rosters', () => {
  const expected = [
    'grey-wolf', 'goblin-scout', 'goblin-slinger', 'forest-bandit', 'thornback-boar',
    'moss-golem', 'goblin-warleader', 'goblin-chieftain',
    'goblin-trailguard', 'mountain-boar', 'goblin-trapper', 'ridge-hawk', 'gorge-wisp',
    'stone-golem', 'bridge-troll', 'rootbound-sentinel',
  ];
  expect(Object.keys(enemySpriteUrls).sort()).toEqual(expected.sort());
});
