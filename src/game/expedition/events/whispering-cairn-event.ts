import type { RandomSource } from '../../random.js';
import { DamageLivingPartyPercentEffect, HealPartyPercentEffect } from './effects.js';
import { EventModel, type EventResolution } from './event-model.js';

export class WhisperingCairnEvent extends EventModel {
  readonly id = 'whispering-cairn';
  readonly pools = ['hollowroot-pass'];
  readonly title = 'Whispering Cairn';
  readonly description = 'A weathered cairn hums beside the mountain path. Faint markings glow between its stones.';
  readonly choices = [
    { id: 'channel-runes', label: 'Channel the runes', description: 'Risk a surge of magic for a chance to restore the squad.' },
    { id: 'rest-beside-cairn', label: 'Rest beside the cairn', description: 'Recover a little health without touching the stones.' },
  ];

  resolve(actionId: string, random: RandomSource): EventResolution {
    this.assertChoice(actionId);
    if (actionId === 'rest-beside-cairn') {
      return {
        title: 'A Sheltered Rest',
        description: 'The squad rests out of the mountain wind.',
        effects: [new HealPartyPercentEffect(0.1, false)],
      };
    }
    return random.next() < 0.5
      ? {
          title: 'The Cairn Answers',
          description: 'Warm light spills from the stones and draws the fallen back to their feet.',
          effects: [new HealPartyPercentEffect(0.5, true)],
        }
      : {
          title: 'A Harsh Echo',
          description: 'The markings flare, then lash the squad with cold light.',
          effects: [new DamageLivingPartyPercentEffect(0.1)],
        };
  }
}
