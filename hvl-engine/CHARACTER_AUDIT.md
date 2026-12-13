# Character audit

Measured from `project.json` and the frame PNGs by `audit-characters.py`; sheets by `make-character-sheets.py`. Every fighter has a move sheet (`docs/character-sheets/<id>-moves.png`: every animation frame by frame with anchor, ground line, hit and hurt boxes) and an ability sheet (`docs/character-sheets/<id>.md`: every move against the key poses it needs).

## Summary

| Fighter | Art | Scale | Frames | Standing height (world px) | Flags | Moves of 3 poses or fewer that start and end on idle |
|---|---|---|---|---|---|---|
| Pulseforge (Legacy) (`pulseforge`) | atlas | 2.25 | 71 | 135 | scale 2, pop 1, reach 10 | 14 of 14 |
| Vela Strike (`velastrike`) | atlas | 2.25 | 70 | 133 | pop 1, reach 11 | 14 of 14 |
| Guy (`guy`) | PNG per pose | 1 | 108 | 156 | none | 2 of 23 |
| Pulseforge (`pulseforge-reactor`) | PNG per pose | 1 | 93 | 150 | anchor 1, reach 1 | 0 of 20 |
| Vera Strike (`vera-strike`) | PNG per pose | 1 | 80 | 142 | scale 2, pop 2, reach 1 | 0 of 19 |
| Astrid (`astrid`) | PNG per pose | 0.84 | 95 | 177 | none | 7 of 19 |

Atlas fighters (Pulseforge, Velastrike) report art touching its crop edge on every frame because atlas crops are tight; that flag is ignored for them. Several remaining flags are intentional dynamic poses (a low walk stride, a lunging sweep, a beam effect), so treat flags as review items.

## What the audit found

- **Guy** is the reference: no flags, per-frame hit boxes, three to five poses per move, smooth sprite rendering.
- **Pulseforge Reactor** is nearly clean (feet were 1-2px high).
- **Vera Strike** had feet floating 1-6px above the ground line on 18 poses, plus a hit box much longer than the drawn backfist.
- **Astrid** was cut off at the source (spear tips cropped), scaled per frame, and had reach mismatches; most moves are three poses that start and end on the idle pose.
- **Pulseforge and Velastrike (legacy)** are small placeholder atlases superseded by Reactor and Vera. Retire them or redraw them to the spec.

## Fixed in code (lossless or data only)

- Astrid: re-cut at one scale with a body anchor, spear tips recovered, 304px canvas, breathing idle, real spear throw and projectile, low spear sweep, reach-matched hit boxes, smooth sprites, jump and launch reaction no longer show attack poses.
- Vera and Reactor: every grounded pose moved down by whole pixels so the lowest foot pixel sits on the ground line (`align-baselines.py`; no resampling).

## Ability polish for Vera and Reactor

Both already had verified combo routes (Vera 7, Reactor 5), CPU routes and exact animation timing. `abilities-polish-config.cjs` adds swing trails to Vera's hk, hp and crouch-hk and Reactor's hk and crouch-hk, and gives Reactor's Burst a readable firing pose (it was one tick).

## Needs a decision

- **Astrid's size.** Her standing sprite is about 177 world px tall, against 156 for Guy, 150 for Reactor and 142 for Vera, and her hurt box is only 140px tall, so her head and hair sit above the area that can be hit (Guy's hurt box is 158 against a 156px body). Either lower her scale from 0.84 to about 0.74 (matches Guy, but every reach box is measured in world px and would need rechecking) or raise her hurt box to about 170 (keeps her tall, but makes her an easier jump-in target). Both change how she plays, so this was left as it is.

## Needs art (cannot be fixed by code)

- In-between poses for any move listed as under its needed pose count in the ability sheets: a wind-up, a contact pose distinct from idle, a follow-through and an ease-back.
- A single model sheet per character (see `CHARACTER_SPEC.md`) so armor, weapon and proportions stay the same in every pose. Astrid's two source sheets still differ in armor and spear style.
- Vera's spinning backfist is drawn about 42px shorter than its hit box: redraw it longer or shorten the box (a balance decision).
- Pulseforge and Velastrike need redrawing or retiring.
