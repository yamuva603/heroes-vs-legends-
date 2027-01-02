# HVL AI Context

Use this file as the short handoff for an AI agent or contributor joining the
repository. `AGENTS.md` remains the binding repository instruction file.

## Project identity

- Product: Myths & Mayhem (internal codename HVL), a 2D arcade tag-team
  fighting engine.
- Runtime: native browser ES modules and Canvas 2D; no bundler is required.
- Simulation: deterministic 60 Hz ticks, one stage coordinate system, positive
  Y downward, rendering-only camera movement.
- Current integration line: `myths-v-legends-v2`. Start at the [root README](../README.md).
- Commit convention: `HVL: <change>`; generated packages use `HVL-` names.

## Source of truth

| Area | Canonical files |
| --- | --- |
| Simulation and collision | `core/engine.mjs`, `core/movement.mjs` |
| Rendering and camera | `core/render.mjs`, `style.css` |
| Input and commands | `core/commands.mjs`, `core/content-tools.mjs` |
| Team, tag and assist behavior | `core/team-ai.mjs`, `core/engine.mjs`, `app.mjs` |
| Hit feel | `core/hit-feel.mjs` (light/medium/heavy/super weight, body reactions, attack sweeps, round finishes), drawn by `core/fx.mjs` |
| Weight | `FALL`, `SHOVE` and `GRIP` in `core/arcade-rules.mjs` (falls faster than rises, knockback that snaps and stops), landing squash, dust and floor shake in `core/fx.mjs`. Changing them needs a new `rollback-N` in `core/lockstep.mjs` |
| Where normals strike | `core/strike-boxes.mjs` (boxes measured from the drawings; a row stops applying when that move's art or box in `project.json` changes) |
| CPU behavior | `core/smart-spar.mjs` (what it presses), `core/cpu-mind.mjs` (habits it has seen, personalities, difficulty) |
| Training and diagnostics | `core/training-rig.mjs`, `core/diagnostics.mjs` |
| Fighter and stage data | `project.json`, `templates/` |
| Browser shell and setup UI | `index.html`, `app.mjs`, `style.css` |
| Look of the menus and fight HUD | One palette and one pixel font, both flat: `:root` in `style.css` and the same list in `core/hud-style.mjs` (`tests/menu.test.mjs` keeps them equal and rejects any other colour). Gold is for the selected item. The font is drawn in `design/plains-pixel.pl`; run it after changing a letter |
| Broken stone, lightning and torn banners | `core/stone.mjs`, carved in code from the same palette: life bar and meter frames in `core/render.mjs`, banners and ledges on character select in `menu.mjs`. Stone is carved once per shape and kept |
| Hand-drawn attacks | `core/move-art.mjs`: lays Codex's drawings from `assets/<id>/moves/` and `effects/` over the tuned moves, without touching timing or collision. Applied at the end of `withMediumNormals`. Add a fighter by adding an entry to `MOVE_ART` |
| Standing in the scene | `core/grounding.mjs`: how far into the floor fighters stand, cast shadows, local lights (fires, lamps, signs) and the marks landings leave, per stage. Drawn by `core/fx.mjs` |
| Arcade cel look | `core/retro-look.mjs`: puts the finished scene on one grid of 2x2 blocks, paints fighters in a few flat tones with a dark outline and keeps the scenery quieter, on the graphics chip, after the effects and before the HUD. Amounts are in `LOOK`. Falls back to plain muting without one. `design/ART_AUDIT.md` lists drawings that need work, measured by `design/art-audit.html` |
| Body drive | `core/body-drive.mjs`: leans, squashes and stretches the whole body through attacks, hits, breathing and steps, from the match clock. Amounts are in `DRIVE` |
| Map brushwork | `core/paint-finish.mjs`: goes over each map drawn in code once, when it is first painted. Amounts are in `BRUSH` and `NIGHT` |
| Body motion | `core/body-motion.mjs`: bends each drawing by height as it is drawn. Walk cycle paced by ground covered, planted feet, stride length, lean, shoulders against hips, wind-up and follow-through, late head and cloth, eased pose changes, hang at the top of a jump, and arms that meet their target. Amounts are in `MOTION`. Reads the match, never writes to it |
| Tokyo's crocodiles | `core/crocodile-crowd.mjs`: turns the audience sheet into crocodiles in the same outfits. A stage opts in with `audience.species:"crocodile"` |
| Fight sounds | `core/fight-sound.mjs`: which real recordings in `assets/sfx/` each hit, block and swing plays, and each fighter's kit (which moves use a weapon, and its pitch). `sound()` in `app.mjs` calls it |
| Supers | `core/super-cinema.mjs` draws the cut-in, the burst behind the last hit and the damage total. `pauseOf` in `core/arcade-rules.mjs` sets how long the fight stops; `state.cinema` says whose super it is. To use close-up art, add `assets/supers/<id>.png` (head and shoulders, facing right, transparent) and the id to `CLOSE_UPS` |
| Getting a map ready | `core/stage-ready.mjs`: `stageAhead(stage,cache)` does one small piece of a map (picture, crowd, heights) and returns false when nothing is left. Menus call it when idle. Painters and heights that take long are generators: `yield` between pieces |
| Big menu moments | `showpiece.mjs`: the scene beside the title bars (new fighters per mode and every `CAST` ticks, the Battle Tower campfire), the VS split, the live stage preview (the fight renderer with `hud:false`), the results banner and `shatter()` between screens |
| Regression coverage | `tests/` |

Do not replace these files with an older handoff or standalone HTML artifact.
The offline HTML is a generated delivery build, not the authoring source.

## Working sequence

1. Inspect the relevant source, data, tests, and recent git history.
2. Make the smallest compatible change.
3. Add a focused regression test.
4. Run project validation, unit tests, browser checks, and the local build as
   appropriate to the change.
5. Update the nearest documentation and changelog.
6. Summarize changed files, tests, limitations, and the resulting commit.

## Common pitfalls

- Sprite anchors, collision boxes, and rendered poses must be changed together.
- Facing mirrors render offsets and collision rectangles; do not hardcode a
  right-facing-only hitbox.
- Keep DOM work in `app.mjs`; core simulation modules must remain reusable.
- Retired legacy roster IDs must not silently reappear in selectors or packs.
- Do not claim Roblox Studio or native Ikemen testing for this browser engine.
