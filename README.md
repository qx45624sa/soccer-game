# Sunset Strikers — Golden Hour Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/qx45624sa/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/qx45624sa/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 2D soccer game for the make.fun bounty
“Make the best soccer game” (https://make.fun/bounty/best-soccer-game-20261207-1600).

## Play

Open `game/index.html` in a desktop browser (Chrome recommended), or serve
`game/` with any static server. Plain static files — no network requests,
works fully offline.

- **Enter / click** — kick off
- **WASD / arrow keys** — move the highlighted Fox (auto-switches to the Fox nearest the ball)
- **Shift** — sprint (drains stamina, recovers when you ease off)
- **Space / J** — pass to the best-placed teammate
- **K** — shoot at the Waves' goal (aim with the mouse)
- **Click the pitch** — pass toward that spot · **Shift-click** — shoot there
- **P** — pause · **R** — restart · **M** — sound on/off
- On-screen **PASS / SHOOT / SPRINT** buttons work with the mouse alone.

## The game

The Ember Foxes host the Azure Waves in the Golden Hour Cup: a two-minute,
5-a-side match on a floodlit pitch at sunset, with a crowd that erupts when
the ball crosses the line.

- Pass, press and shoot: teammates hold a shape and offer for a pass, the
  Waves hunt the ball and tackle, and both goalkeepers track the ball and
  dive at shots.
- Stamina matters: sprinting wears a player out, and a tired player cannot
  sprint until they recover.
- A hard shot rises off the turf with a motion trail; the crowd jumps, flags
  wave, and confetti falls on every goal.
- The scoreboard shows both teams, the score and the match clock; at 00:00
  the whistle blows for full time and the result screen offers a rematch.

All art is drawn in code and all sounds are synthesized live with WebAudio —
no assets are downloaded or copied in.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `buildDossier`.
- `game/index.html` — the playable game; `game/src/` holds one module per
  job: `config`, `audio`, `input`, `physics`, `ai`, `crowd`, `render`, `main`.
- `screenshots/` — four real renders of the game: kickoff, attack, goal,
  full time.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see `LICENSE`.
