import type { RandomSource } from '../../random.js';
import { DamageLivingPartyPercentEffect, GrantCrownsEffect } from './effects.js';
import { EventModel, type EventResolution } from './event-model.js';

export class GoblinSnareEvent extends EventModel {
  readonly id = 'goblin-snare';
  readonly pools = ['frontier'];
  readonly title = 'Goblin Snare';
  readonly description = 'A goblin cache hangs above the path, held by a web of thin wires.';
  readonly choices = [
    { id: 'open-cache', label: 'Open the cache', description: 'Risk a trap for a chance at Crowns.' },
    { id: 'avoid-snare', label: 'Walk around', description: 'Leave the cache and its danger behind.' },
  ];

  resolve(actionId: string, random: RandomSource): EventResolution {
    this.assertChoice(actionId);
    if (actionId === 'avoid-snare') {
      return {
        title: 'A Quiet Detour',
        description: 'The squad keeps its distance from the goblin wires.',
        effects: [],
        details: ['No health or Crowns gained or lost.'],
      };
    }
    return random.next() < 0.5
      ? {
          title: 'Goblin Cache',
          description: 'The cache opens without setting off the snare.',
          effects: [new GrantCrownsEffect(40)],
        }
      : {
          title: 'Sprung Snare',
          description: 'The wires snap tight as the squad reaches for the cache.',
          effects: [new DamageLivingPartyPercentEffect(0.12)],
        };
  }
}
