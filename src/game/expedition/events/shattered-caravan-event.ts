import type { RandomSource } from '../../random.js';
import { DamageLivingPartyPercentEffect, GrantCrownsEffect, HealPartyPercentEffect } from './effects.js';
import { EventModel, type EventResolution } from './event-model.js';

export class ShatteredCaravanEvent extends EventModel {
  readonly id = 'shattered-caravan';
  readonly pools = ['hollowroot-pass'];
  readonly title = 'Shattered Caravan';
  readonly description = 'A caravan lies broken below the mountain trail. Loose stones still tumble past it.';
  readonly choices = [
    { id: 'salvage-cargo', label: 'Salvage the cargo', description: 'Take Crowns from the wreck, but brave the falling stones.' },
    { id: 'take-shelter', label: 'Take shelter', description: 'Use the remaining medicine to restore some health.' },
  ];

  resolve(actionId: string, _random: RandomSource): EventResolution {
    this.assertChoice(actionId);
    return actionId === 'salvage-cargo'
      ? {
          title: 'Salvaged Cargo',
          description: 'The squad retrieves valuables but takes a battering from the unstable slope.',
          effects: [new GrantCrownsEffect(35), new DamageLivingPartyPercentEffect(0.08)],
        }
      : {
          title: 'Shelter in the Wreck',
          description: 'The squad finds dry cover and a small stock of medicine.',
          effects: [new HealPartyPercentEffect(0.15, false)],
        };
  }
}
