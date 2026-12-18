[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/yuji619/makefun-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/yuji619/makefun-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

# Lanternfall Duel — a card duel by lantern light

Two heroes, two lanterns, one table. **Lanternfall Duel** is a complete
one-on-one card game: spend growing energy on ember pups, cinder golems
and an aurora dragon, trade blows across a lantern-lit table, and bring
the rival's giant life total to zero before yours goes dark.

![Mid-battle: four minions a side, life totals at 14 and 11, a combo burning](screenshots/3-lantern-battle.jpg)

## The duel

- **Energy grows every round** (2, 3, 4 … up to 10). Big cards wait for
  big rounds; cheap cards keep the early table busy.
- **20 original cards** — 14 minions and 6 spells across six element
  suits (Ember, Tide, Grove, Storm, Moon, Star). Every card face shows a
  huge cost gem, attack/health badges and its rules text; all creature
  art is procedural SVG drawn in code, so the game ships no image files.
- **Keywords** — **RUSH** attacks the turn it lands, **GUARD** must be
  attacked first, **DRAIN** heals your hero for the damage it deals.
  Spells burn single targets, rain starfall on a whole board, heal,
  draw and bless.
- **Combos** — your third and later actions each turn hit for +1, so
  sequencing a turn well is worth real damage.
- **Three rivals** — 🌸 Cozy (Pip the Imp, 26 life, daydreams),
  ⭐ Standard (Warden Vex, 30 life), 🔥 Sharp (Queen Morvane, 34 life,
  heavier deck, trades like she means it). Each plays a full animated
  turn: cards, spells, attacks, a running battle log.
- **Settlement** — victory and defeat screens with 1–3 stars, cards
  played, damage dealt and your all-time record. Wins, losses, fastest
  win, difficulty and mute persist in `localStorage`.
- **Sound** — card slaps, spell chimes, clashes and fanfares synthesised
  with WebAudio; no audio files. `M` mutes.

![Opening position: your five-card hand fanned under the rival's card backs, life 30 to 28](screenshots/2-duel-start.jpg)

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Play a glowing card; click a ready minion, then a target, to attack |
| 1–8 | Pick a card from your hand |
| Enter | Play the picked card / confirm the target cursor |
| Q | Cycle ready attackers |
| Tab | Cycle valid targets |
| E | End turn |
| M | Mute / unmute |
| Esc | Cancel selection / pause menu (concede lives there) |

## Running it

Static files under `game/`, no build step and no network requests — serve
the folder with Node 22:

```sh
node serve.ts        # then open http://localhost:8080
```

Any static HTTP server pointed at `game/` works too. Screenshot states are
deterministic: `?shot=title|start|play|victory|defeat&seed=7` (see
`shots.json`). The make.fun entry program is `main.ts`; outside the
grader, `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the dossier.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/cards.js`
  with the card pool and procedural art, `src/main.js`, `src/audio.js`)
- `main.ts` — entry program that hands in `game/`, `screenshots/` and the dossier
- `vendor/makefun-game.ts` — make.fun library, copied from the kit unchanged
- `serve.ts` — tiny static server for local play
- `screenshots/` — real renders of the game (see `shots.json`)

MIT licensed. Original name, cards, art and sounds throughout.
