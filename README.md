# Veiled Frontier

A daily expedition RPG played inside a Reddit post. Lead a three-member squad into an unfamiliar continent, survive short runs of automatic battles and story events, and build an outpost as you search for the world's secret.

## How to play

1. Open the game post and select **Play**. In **Set up squad**, equip your three members and spend any earned attribute points. Select **Save Loadout** when you change equipment.
2. Select **Start expedition**, choose an available area, and begin. Combat plays automatically using each member's equipped weapon skills. Speed determines how often they act; the main skill fires before the secondary skill. Squad health carries between encounters.
3. After each combat victory before the final encounter, choose one of three random upgrades. Upgrades last for that expedition, can be selected again for a stronger effect, and may work with all weapons or with a matching weapon classification. Story events present choices or outcomes between battles.
4. Finish the expedition to earn Crowns, squad XP, and a chance at equipment. On the results screen, keep or discard equipment; more options become available when you build the matching settlement buildings. A defeat or abandoned run gives no rewards.
5. Spend Crowns in **Vanguard Settlement** on buildings and the route to Hollowroot Pass. Shop buildings sell basic gear. The Vault stores extra equipment, the Marketplace improves trading, and the Archive unlocks Discoveries.

The **Frontier** is available immediately. Completing normal expeditions eventually reveals its boss. Defeat that boss and fund the bridge to reach **Hollowroot Pass**, which has its own enemies, events, weapons, and boss. You can complete **five successful expeditions per UTC day**; the allowance resets at 00:00 UTC. Failed and abandoned runs do not use an allowance.

## Controls

- In **Set up squad**, click an item and then a compatible slot, or drag it into place. Right-click an equipped item to unequip it. Save the loadout before leaving if you want those changes in the next expedition.
- During combat, **Skip** advances only the current encounter's playback. It does not change the server-resolved outcome.
- During an expedition, **Abandon expedition** asks for confirmation and ends the run without rewards.
- The header's settings menu contains **Open Full View**; the exit icon returns to the title screen.

## What persists

Your squad level, member attribute points, equipment, inventory, Crowns, settlement progress, and area unlocks are saved for your Reddit account. Each expedition starts with full squad health and a fresh set of temporary upgrades. Combat outcomes and rewards are resolved on the Devvit server; player data is stored in Devvit Redis.

## Development

Built with Devvit Web, React, Phaser, TypeScript, Vite, Express, and Vitest. The game runs as a Reddit Interactive Post, with an Express server inside Devvit for gameplay and persistence. No separate hosted backend is required.

Requires Node.js 24.18 or newer and a Devvit account.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

`npm run dev` starts Devvit playtest in the subreddit configured in `devvit.json`. To upload a private build for a demo post, use `npx devvit upload`. The app adds a subreddit moderator menu action named **Create Veiled Frontier expedition** for creating a playable post.
