# Emberwood Vale

[![make.fun](https://make.fun/badge.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Survival Game](https://make.fun/c/best-survival-game-20261130-2200/badge.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Built with Muse](https://make.fun/muse-badge.svg)](https://make.fun)

A top-down 2D survival game. You are a stranded wayfarer in a forested vale.
Survive three full days, then light the signal beacon before dawn of Day 4
and be rescued.

## How to play

- **Gather** — chop trees for wood, mine rocks for stone, pick berry bushes,
  gather fiber grass. Everything you need grows in the vale.
- **Eat** — hunger drains over time; at zero hunger your health drains.
  Eat berries raw, or cook them at a campfire for a much better meal.
- **Craft** — press **C** for the craft menu: campfire, torch, cooked
  berries, wooden spikes, and finally the signal beacon.
- **Survive the night** — grey wolves hunt at dusk and after dark. They
  will not step into campfire light, and spikes hurt them. Fight back
  with your hatchet.
- **Win** — build the signal beacon (12 wood, 6 stone, 4 fiber), light it
  with **E**, and stay alive until dawn of Day 4. If dawn comes with no
  signal burning, the rescue sails on without you.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| Mouse click / Space | Chop, mine, pick, attack (toward cursor) |
| E | Use selected item, cook at a campfire, light the beacon |
| 1–6 | Select hotbar slot (press again to use) |
| C / Tab | Craft menu |
| Esc | Pause |

## Details

- Seeded procedural vale: same `?seed=N` always grows the same world.
- Full day/night cycle (~150 s per day), dusk warnings, a rain shower on
  Day 2, drifting clouds.
- Deterministic world generation, synthesized WebAudio sound effects
  (no audio files), canvas art drawn entirely in code (no image files).
- Screenshot staging: `?shot=title|day|night|build` with `?seed=N`.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in with `MAKEFUN_OUTPUT_DIR=out node main.ts`.
