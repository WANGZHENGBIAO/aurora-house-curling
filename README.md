# Aurora House — Curling

An original, complete curling game that runs offline in a desktop browser
from static files. You play Amber against Teal's computer skip over 4 ends,
8 stones each per end, with the hammer (last stone) passing to the team
that did not score.

## Play

Serve the folder and open the game, or open `game/index.html` in Chrome:

    node serve.ts        # then open http://localhost:8080

- Mouse aims (the dotted line previews the curl), wheel or W/S sets weight
- 1/2/3 or the buttons pick Guard / Draw / Takeout; A/D sets curl direction
- Space or the Throw button delivers the stone
- Hold the mouse or Space while it slides to sweep: sweeping leaves a brush
  trail, cuts friction and holds the line straighter
- F fast-forwards, M mutes, R starts a new match

Rules implemented: hog-line removal, free-guard protection for the first
four stones, closest-stone scoring, hammer passing / blank-end retention,
stone collisions with takeouts, and an AI skip that guards, draws, freezes
and takes out counting stones.

## Hand in

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output and
writes `dossier.json` with the vendored make.fun library.
Screenshots are real renders of the game (`?shot=aim|sweep|end|title`).

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/WANGZHENGBIAO/aurora-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/WANGZHENGBIAO/aurora-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
