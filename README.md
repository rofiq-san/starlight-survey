# starlight-survey

[![Starlight Survey — Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Starlight Survey rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rofiq-san/starlight-survey/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Starlight Survey reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rofiq-san/starlight-survey/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Survey is a complete space exploration game: fly the survey ship
**SS Wayfinder** across the Kestrel Reach sector (2400×1600) and survey all six
sites before your fuel or hull runs out.

- **Verdania** — 48◆, **Cinder** — 52◆, **Frostbite** — 44◆,
  **Gilded Reef** — 60◆, **The Hollow** — 56◆, **Whisper Nebula** — 64◆
- Hold **E** for 4 seconds near a site to scan it (or click a site to
  autopilot there and scan on arrival).
- Dock at **Kestrel Anchorage** to refuel and repair the hull.
- Fuel pods give +30 fuel / +4◆; asteroids cost −8 hull.
- Win by surveying all six sites (time bonus up to +420); lose at 0 fuel
  or 0 hull. Original 2D canvas art, synthesized WebAudio sound, no copied
  assets, no network, keyboard + mouse, desktop browser.

## Run it

Serve it locally and open http://localhost:8080:

```sh
node serve.ts
```

Or build the submission output (copies `game/` and `screenshots/` to `out/`
and writes `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `main.ts` — entry point: copies the game and screenshots, writes the
  dossier with the vendored make.fun library
- `serve.ts` — local static server for play-testing
- `game/` — the game itself (`index.html` + ES modules under `src/`)
- `screenshots/` — 4 screenshots, 1280×720 (start / play / survey / end)
- `vendor/makefun-game.ts` — make.fun library from the competition kit,
  unmodified

<sub>Entered on [make.fun](https://make.fun/?ref=ayr9rpjv&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
