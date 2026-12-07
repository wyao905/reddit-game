import type { RandomSource } from '../../random.js';
import { EventModel, type EventResolution } from './event-model.js';

export class FrontierBossDiscoveryEvent extends EventModel {
  readonly id = 'frontier-boss-discovery';
  readonly pools = ['argent-frontier-boss-discovery'];
  readonly title = 'The Chieftain\'s Trail';
  readonly description = 'Goblins retreat toward a fortified hill camp. Their banners reveal where the chieftain commands them.';
  readonly choices = [{ id: 'mark-route', label: 'Mark the route', description: 'Prepare to confront the Goblin Chieftain.' }];

  resolve(actionId: string, _random: RandomSource): EventResolution {
    this.assertChoice(actionId);
    return { title: this.title, description: 'The squad maps the camp. The Goblin Chieftain can now be challenged.', effects: [] };
  }
}

export class HollowrootBossDiscoveryEvent extends EventModel {
  readonly id = 'hollowroot-boss-discovery';
  readonly pools = ['hollowroot-pass-boss-discovery'];
  readonly title = 'The Rootbound Gate';
  readonly description = 'The trail reaches an ancient stone arch. Beyond it, a massive sentinel stirs among the roots.';
  readonly choices = [{ id: 'mark-route', label: 'Mark the route', description: 'Prepare to face the Rootbound Sentinel.' }];

  resolve(actionId: string, _random: RandomSource): EventResolution {
    this.assertChoice(actionId);
    return { title: this.title, description: 'The squad marks a path to the arch. The Rootbound Sentinel can now be challenged.', effects: [] };
  }
}
