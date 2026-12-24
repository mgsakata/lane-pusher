# lane-pusher — project conventions

A neon-arcade lane-defense game for the browser: enemies and power-ups stream
down two lanes, you switch lanes, auto-fire, build a loadout, and survive
escalating waves and bosses. Backed by a small global leaderboard service.

## Stack
- Vanilla **TypeScript + HTML5 Canvas**, bundled with **Vite**. No game engine,
  no framework, no renderer library.
- **Everything is generated in code** — procedural visuals (glow, trails,
  particles, parallax starfield) and fully synthesized Web Audio. There are no
  image or audio files, and adding one would forfeit the point: tiny bundle,
  crisp at any resolution, works offline.
- Leaderboard service in `server/`: Express 5 + `better-sqlite3`, run with `tsx`.
- Node 22. Tests: **Vitest**.

## Code style
- Comments explain *why*, not *what*.
- `config.ts` holds tuning constants and definitions; `balance.ts` holds the
  derived curves (wave HP scaling, spawn intervals, projectile damage). Tuning
  changes belong there, not sprinkled through `game.ts`.
- The game core is decoupled from rendering and input and talks over a **typed
  event bus** (`events.ts`). Keep `render.ts` a pure consumer of state — no game
  logic in the draw path.
- Types live in `types.ts` and are shared; don't redeclare shapes locally.

## Modules
- `game.ts` — the simulation: waves, collisions, abilities, boss behaviour.
- `spawner.ts` — what appears when, driven by `balance.ts`.
- `powerups.ts` / `config.ts` / `balance.ts` — loadout, definitions, tuning.
- `render.ts` — canvas drawing only. `audio.ts` — synthesized `SoundEngine`.
- `input.ts` — keyboard/pointer, including the on-screen ability/pause/mute hit
  targets. `main.ts` — wiring and the frame loop.
- `leaderboard.ts` / `nameEntry.ts` — score submission and the DOM name overlay.
- `testing/sim.ts` — headless full-game simulation used by the tests.

## Conventions
- **The simulation is deterministic**, which is what makes `simulation.test.ts`
  and the daily-seed tests possible. Anything reaching for `Math.random()`
  directly in game logic breaks that — thread the seeded RNG instead.
- The game must run **fully without the API**: if the leaderboard server is
  unreachable, the board hides itself and play is unaffected. Never make a
  network call a precondition for starting or continuing a run.
- Audio cannot start before a user gesture — browsers block it. The first tap
  starts both the run and the `SoundEngine`.
- Leaderboard anti-tamper: each run gets a single-use, server-issued session key
  and the score is AES-GCM encrypted with it (Web Crypto ↔ Node crypto). This
  deters casual tampering only — the client holds the key. The real fix, if it
  ever matters, is server-side replay validation using the deterministic sim.
- **`npm start` does not build.** On a host, build and start are separate steps;
  `/api/health` is there for a healthcheck.
- **The game runs under a path** (`artificiallysmart.com/lanepusher/`), which
  Caddy strips. Keep every asset and API URL relative; a leading `/` would hit
  the home page instead. Server setup: `docs/DEPLOY.md`.
- The leaderboard is one SQLite file, written next to the code by default, which
  **is wiped on every deploy** on an ephemeral filesystem. Point `LEADERBOARD_DB`
  at persistent storage in production; the `-wal`/`-shm` siblings follow it.

## Commands
```bash
npm run dev              # game on :5173 + leaderboard API on :8787 (proxied at /api)
npm test                 # unit + balance + headless simulation
npm run build
npm run typecheck:server
npm run serve            # build, then serve game + API together on :8787
```
