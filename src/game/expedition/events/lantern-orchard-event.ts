import type { RandomSource } from '../../random.js';
import { GrantCrownsEffect, HealPartyPercentEffect } from './effects.js';
import { EventModel, type EventResolution } from './event-model.js';

export class LanternOrchardEvent extends EventModel {
  readonly id = 'lantern-orchard';
  readonly pools = ['frontier'];
  readonly title = 'Lantern Orchard';
  readonly description =
    'Lantern-bright fruit grows beside the trail. A passing trader offers to buy the harvest.';
  readonly choices = [
    { id: 'eat-fruit', label: 'Share the fruit', description: 'Restore some health to members still standing.' },
    { id: 'sell-fruit', label: 'Sell the fruit', description: 'Secure bonus Crowns if the expedition succeeds.' },
  ];

  resolve(actionId: string, _random: RandomSource): EventResolution {
    this.assertChoice(actionId);
    return actionId === 'eat-fruit'
      ? {
          title: 'A Sweet Respite',
          description: 'The squad shares the fruit and feels its strength return.',
          effects: [new HealPartyPercentEffect(0.2, false)],
        }
      : {
          title: 'A Good Harvest',
          description: 'The trader pays for the gathered fruit.',
          effects: [new GrantCrownsEffect(25)],
        };
  }
}
