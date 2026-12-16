# The Last Deck

The Dealer left you a deck and a warning. “Every door demands a hand.”

**The Antechamber** is the first playable encounter in an original gothic horror deckbuilder. Read The Crawling Man's intent, budget three energy, and survive long enough to open the door.

## Play locally

Use Node.js 22.12 or newer. The Cloud environment was tested with Node.js 24.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Select a card, then click or tap **Play** or target The Crawling Man for an attack. Use **End Turn** to pass. With a keyboard, select cards using the number keys and press Enter to play the selection. Audio starts when you enter the encounter. Settings include mute, per-bus volume, and reduced motion. Landscape gives the art the most space. Portrait rearranges the hand into two rows.

## Development checks

```sh
npm run typecheck
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

With preview running separately, run `npm run test:browser`. It uses `/usr/bin/chromium` when available. Set `CHROMIUM_PATH` for another compatible installed Chromium, or run `npx playwright install chromium` where the platform permits browser downloads. Set `PLAYTEST_URL` to test a different local port. Screenshots go to the ignored `playtest-results/` directory.

Deploy the entire `dist/` directory to a static host. Runtime files, artwork, fonts, and audio synthesis are local to the bundle.

## Project notes

- [Game design](docs/GAME_DESIGN.md)
- [Art direction](docs/ART_DIRECTION.md)
- [Audio direction](docs/AUDIO_DIRECTION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Asset manifest](docs/ASSET_MANIFEST.md)
- [Roadmap](docs/ROADMAP.md)
