# VOID SALVAGE

[![Make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/adhiejoey/makefun-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/adhiejoey/makefun-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**VOID SALVAGE** — pilot the salvage tug *Kestrel-9* through a collapsing neon asteroid belt. Blast asteroids, haul glowing salvage pods, chain combo kills, spend salvage credits on upgrades between waves, and break a Dreadnought boss every 5th wave.

The twist no other entry has: **ECHO WINGMAN**. Every life you lose leaves a ghost echo of that life's flight — a translucent replay of exactly where you flew and what you shot — that keeps fighting beside you. Time is the fourth dimension here: your past keeps flying with you.

## Run it

```sh
cd game
python3 -m http.server 8000
# open http://127.0.0.1:8000/ in a desktop browser
```

No build step, no network requests at runtime, no audio files. Three.js r160 is vendored in `game/vendor/`.

## Controls

- **WASD / Arrows** — thrust
- **Mouse** — aim the cannon
- **Click / Space** — fire (watch the HEAT gauge; overheating locks the gun)
- **Shift** — ion dash
- **P / Esc** — pause · **M** — mute

## Systems

1. **Hull + shield** — shield absorbs first, hull is your life; 3 lives per run.
2. **Heat** — sustained fire overheats the cannon.
3. **Ion dash** — burst of speed on a cooldown.
4. **Combo multiplier** — kills chained inside 4 s raise the score multiplier up to x3.
5. **Salvage credits** — pods and rocks pay credits; 6 upgrades in the between-wave shop.
6. **Missions** — 5 per-run objectives with pass/fail shown on the debrief.
7. **Waves + boss** — escalating asteroid waves; a Dreadnought with a health bar every 5th wave.
8. **Echo wingman** — ghosts of lost lives replay their flight and fire their shots.
9. **Radio story** — dispatcher RAE narrates the run as the belt collapses.
10. **Procedural audio** — all SFX are WebAudio synth, no files.

## Tech

- Three.js r160 (vendored, MIT), low-poly toon meshes with ink keylines, custom GLSL sky dome, pooled GPU particle system (one `THREE.Points`, additive blending).
- Fixed 60 Hz simulation with a capped accumulator; deterministic seeded RNG (mulberry32) — no `Math.random` in gameplay.
- Deterministic screenshot mode: `?shot=cover|play|boss|over&t=<seconds>` stages one frame and sets `window.__shotReady`.
- Screens: title → how-to → briefing → play ⇄ pause → wave-clear shop → game-over debrief with grade.

## Entry notes

- `main.ts` (Node 22 stdlib only) copies `game/` + `screenshots/` into `MAKEFUN_OUTPUT_DIR` and writes `out/dossier.json` (schema `makefun/dossier/v1`). It refuses when `game/index.html` is missing, `screenshots/` is empty, there are more than 4 screenshots, or any screenshot exceeds 262144 bytes. Two runs produce byte-identical output.
- Screenshots in `screenshots/` are real renders of this game captured in headless Chromium from the `?shot=` modes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=adhiejoey&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
