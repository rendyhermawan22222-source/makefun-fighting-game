[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/rendyhermawan22222-source/makefun-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/rendyhermawan22222-source/makefun-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Silat Arena — Duel Nusantara

**Silat Arena: Duel Nusantara** is an original two-player pencak-silat fighting game built for make.fun's ["Make the best two-player fighting game" bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) ($100 in USDC).

Two pendekar meet on one screen: **Raka — Harimau Betawi**, a fast striker who chains jabs into a leaping tiger special, and **Sari — Garuda Minang**, a heavy grappler with long reach and a three-hit Garuda claw. Every move has real frame data — startup, active and recovery, reach, damage, hitstun and blockstun — so the match-up can be learned: block high and mid by holding away, crouch-block the low kicks, punish a whiffed spinning kick, and spend a full meter on a special that can turn a round.

## What is in the game

- **2 fighters, 6 moves each** — jab, cross, low kick, spinning kick, sweep (knockdown) and a meter-powered special, each with its own range, damage and recovery.
- **3 modes** — local versus on one keyboard, vs CPU with 3 difficulties (Pemula / Pendekar / Guru Silat, a readable AI that approaches, pokes, blocks, punishes whiffs and fires its special), and a training mode with a dummy and on-screen frame data.
- **3 stages** — Borobudur Dawn, Jakarta Rooftop Rain, Bali Temple Night, each with its own sky, skyline, crowd, torches and weather.
- **A real fighting-game core** — best-of-3 rounds, 99-second timer, hitstop, screen shake, hit sparks, combo counter, chip damage on block, knockdowns, dash and jump, round and K.O. banners, rematch.
- **Feel and sound** — WebAudio-synthesized hits, blocks, gongs and crowd murmur; all art drawn in code on canvas, no borrowed assets.

## Controls

- **P1 (Raka):** A/D move · W jump · S crouch · F jab · G cross · H low kick · J spin kick · K sweep · L special · Shift dash
- **P2 (Sari):** ←/→ move · ↑ jump · ↓ crouch · Num1 jab · Num2 cross · Num3 low kick · Num0 spin kick · Num. sweep · NumEnter special · Shift dash
- Hold **away** from your opponent to block (crouch-block stops low kicks) · P / Esc pauses · Enter confirms

## Run it

Serve the `game/` folder with any static server and open it in a desktop browser:

```bash
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no dependencies — plain Canvas and ES modules.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot, screens and the loop
- `game/src/world.js` — the fight simulation (rounds, hits, meter, combos)
- `game/src/fighters.js` — the roster and every move's frame data
- `game/src/ai.js` — the CPU opponent brain (3 difficulties)
- `game/src/render.js` — stages, fighters, HUD and banners, all drawn in code
- `game/src/input.js` — two-player keyboard input
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|end|stage`)
- `game/src/config.js`, `game/src/random.js` — tuning, stages, seeded RNG
- `main.ts` — hands the game in (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `screenshots/` — 4 real renders of the game's own code: title, mid-fight special, K.O., rainy stage
