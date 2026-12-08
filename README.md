# Veiled Frontier

A daily expedition RPG played inside Reddit. Lead a three-member squad into an unfamiliar continent, battle through encounters and events, and build an outpost as you search for the secret of the new land.

## How to play

1. Open the game post and select **Play**. In **Set up squad**, you can equip and setup your team members and save your loadout.
2. Select **Start expedition**, choose an available area, and begin your journey. Combat plays automatically using each member's equipped weapon skills.
3. After each victory, choose one of three random upgrades. Upgrades only last for your current expedition and can be selected multiple times. They drastically change your squad's combat prowess.
4. Finish the expedition to earn Crowns, squad XP, and items. A defeat or abandoned run gives no rewards.
5. Spend Crowns in **Vanguard Settlement** on buildings and projects to unlock additional areas. Some buildings can also unlock additional features.

## What persists

Your squad level, member attribute points, equipment, inventory, Crowns, settlement progress, and area unlocks are saved for your Reddit account. Each expedition starts with full squad health. Combat outcomes and rewards are resolved on the Devvit server; player data is stored in Devvit Redis.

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