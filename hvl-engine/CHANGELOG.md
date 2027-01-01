# Changelog

## One arcade look for fighters and maps, and bodies that move behind every pose

- Everything in a fight is now made of the same size of pixel. Fighters are painted in a few flat tones with strong colour and one dark outline. Maps keep more tones and less colour, so they sit behind. `core/retro-look.mjs`.
- The six maps drawn in code, and the heights above them, have brushwork: uneven edges, stepped light, strokes on every surface and line work. Less haze. `core/paint-finish.mjs`.
- Fighters load back before a blow, throw their weight into it, hold, and return loosely. A struck body snaps back at once and rights itself. Waiting fighters breathe and walking ones rise and fall. `core/body-drive.mjs`. Timing, reach and hit boxes are the same.
- Fitting the picture to the window no longer takes longer than drawing it: about a third less time per frame on a laptop. `core/arena-display.mjs`.

## Super jumps, a camera that follows, and a world above every map

- Super jumps (down, then up) reach about 400 pixels instead of about 160, can go forward or back, and land with weight. Ordinary jumps are a little higher, hang briefly and fall harder. Dashes burst and ease out.
- The camera follows a high jump until the floor leaves the screen, without zooming or stretching. A marker shows where a fighter out of view is.
- All eight maps go on upward, each with something large moving up there. `core/stage-heights.mjs`, `core/heights-city.mjs`, `core/heights-wild.mjs`.
- Jumps show push-off, rise, top and fall by speed. Light fighters somersault, heavy and caped ones lean or roll. Landings squash with the height fallen. One clear shadow under the feet.
- The CPU super jumps now and then, and waits under a fighter who is high up.
- Fighters are framed about 12% larger on seven maps.
- Shared rules: [docs/ARCADE_MOTION.md](docs/ARCADE_MOTION.md). Drawings still needed: [design/ANIMATION_DRAWINGS.md](design/ANIMATION_DRAWINGS.md), [design/AIR_POSES.md](design/AIR_POSES.md).

## Maps hold still, and Ember Gate is playable

- Stage pictures no longer stretch. They widened with the camera while their height stayed fixed, which bent moons and buildings. One scale now covers the whole picture.
- The camera holds one size through walking, hits, supers and ordinary jumps. It pulls back only when fighters would leave the sides, lifts only for high jumps, and moves in only on a K.O.
- Ember Gate is on the stage screen.

## Fractured Plains, the first stage with real depth

- New stage cut from the title painting: sky, far dunes, near ruins, a stone plaza in perspective, banners, columns and front rocks each move at their own distance. Zooming moves the camera into the scene.
- Fighters are framed larger there. Heavy blows shake the banners, light the rune in the floor and blow sand across the stones.
- Findings and how to build the next one: [docs/STAGE_DEPTH.md](docs/STAGE_DEPTH.md)

## Hit recovery and pacing

- A fighter who was just hit can guard, move and jump right away but not attack: 9 ticks after a light, 13 after a medium, 18 after a heavy or super, 8 after getting up. Hitstun and combos are unchanged. A full-bar super still works.
- CPUs cover up after being hit, and the lower levels step back while you recover.

## CPU playtest and technique timing

- Synced the new techniques' opening poses, impact frames and afterimages with the combat tick. Preserved the existing hitboxes and frame data.
- Overload and Lion Blade leave space for their diving attacks and check landing time. Easy can occasionally counter a slow strike after its normal reaction delay.
- Added a repeatable [roster playtest](CPU_SCOUTING.md) and tests for timing, aerial decisions, wing mounts and Easy parries.

## Overload · local art pass

- Added a close-up portrait and 218 provisional pixel drawings for 40 states using the exported Y Bot joint library. [Rebuild instructions and limitations](design/overload/README.md)
- Replaced legacy sheet references and menu cleanup with transparent individual frames. Added checks for both facings, move timing, transparency and ground alignment.

## Myths v Legends v2 · Local setup

- Added Windows launchers, root test and build commands, and a playable-source README.
- Fixed the offline package to include the current module graph, portraits, stage preview and alter sprites.
- Updated browser checks for the live menu, Tokyo Station, tag controls and current combo data.
- Kept the game rules and fighter data unchanged. Archived the old Native 008 handoff documents.

## Best-of-3 rounds, victory screens and the Arcade ladder

- `core/match-flow.mjs` layers rounds above `createMatch`: Arcade, Versus, Team Versus and Team vs CPU are first to `rules.roundsToWin` (default 2); each round is a fresh match, draws award no round and the match is capped at five rounds. Training stays one endless round; engine single-round behaviour is unchanged.
- Canvas HUD: "ROUND n" / "FINAL ROUND" then "FIGHT!" intro (1.5 s, inputs ignored) and round-win pips beside each life bar.
- `match-screens.mjs`: victory screen (winner portraits, Rematch / Character Select / Main Menu), Arcade "STAGE n/4" VS card, Continue / Quit and Champion screens.
- Arcade: player one picks a fighter and faces the other four in a seeded shuffle at Easy, Normal, Normal, Hard CPU.

## Ronin-7, the synthetic dual-saber fighter

- New playable fighter `synth-dual-saber` (Ronin-7) from `design/SYNTH_DUAL_SABER.md`: 56 frames drawn by a procedural rig (`design/synth-dual-saber/`) with one ground anchor and a fixed blade length; palette variants stored as `paletteVariants` metadata.
- Moves: Crimson Wave (P), Saber Throw (back+P or 214+LP, a returning projectile), Twin Saber Thrust (forward+P or 236+HP, dashing lunge, knockdown), Twin Fang Rush signature, Rising Fang launcher, Fang Drop air dive.
- 18 verified combo routes; CPU uses the rush, dive, throw and thrust. Saved projects gain any built-in fighter they are missing.

## Free specials, Wing Shot and special-move combos

- Smoke Veil, Pulse Beam, Violet Rush and Ascension cost no meter; their existing cooldowns limit them, and the HUD bar shows the recharge. Saved projects are migrated.
- Astrid's new Wing Shot: in flight, P fires a downward feather volley (flight-only, 40-tick cooldown, cancels into Wingspear on hit).
- Projectile hits now report the move that fired them instead of always `special`.
- 13 new verified combos (57 total) built on the specials: Veil Rush, jump-in Dive Kick/Plunge, Piston/Kick Beam routes, jump-in Reactor Stomp, Violet Rush extensions into Violet Spark, Wing Volley and Feather Lance Dive. New cancels: Pulseforge air LP/LK → Reactor Stomp, HK → Pulse Beam, LP → Piston Rush; Reactor Stomp command priority raised so it wins over air HK.
- CPU follows routes that include Ascension or Smoke Veil, flies and fires Wing Shots as Astrid, and dives with Violet Dive as Vera.

## Vera and Reactor ability polish

- Swing trails on kicks, sweeps and heavy strikes; Reactor Burst firing pose is now readable (`abilities-polish-config.cjs`).

## Astrid combo routes

- Five verified Astrid combos (ground chain, low sweep chain, launcher air cascade, long reach cancel, Ascension Wing Finish), air-hit cancel into Ascension, longer air knee stun, combo test `wait` field.

## Astrid combat pass 1

- Recovered cropped spear art, new thrown spear sprite, real spear-throw animation, low spear sweep animation and trail, reach-matched hit boxes, smooth sprite rendering.

## Astrid art pass 1

- Re-cut Astrid frames at one uniform scale, body-anchored, feet on the ground line (`cut-astrid-uniform.py`).
- Added a 4-frame breathing idle and made ground attacks start and end on the idle stance (`astrid-art-config.cjs`).

## Astrid feel pass 1

- Faster Astrid movement and normals with frame advantage preserved, chains, forward lunges and crouch hurtboxes (`astrid-feel-config.cjs`).
- Added Astrid CPU routes to `smart-spar.mjs` so she no longer loops jab and crouching kick.

## Engine 004 combat refinement

- Added Bolt and Cinder with collision-driven practice poses and two playable combo lessons.
- Added lab-specific ground and aerial chains, launcher jump cancel, shorter locks and responsive steering.
- Improved input capture around Play controls and retained effects across simulation catch-up.

## Engine 003 Studio continuation

- Added asset registration, replacement, renaming, previews, audits and portable packages.
- Added named project snapshots, undo for direct Studio editing, draft property reset and seven playable development templates.
- Added artwork requirements, content warnings, replay checksums, a performance overlay and a simulation benchmark.

## Engine 003 foundation

- Added release, charge, hold, sequential and staggered chord inputs, configurable mappings and a live command debugger.
- Added data-driven mobility, custom timed states, multiple collision regions, cancel conditions, air guarding and juggle limits.
- Added optional team tags and KO replacement, projectile motion, effect styling and training tapes.
- Kept earlier published builds and replay version checks independent.

## Engine 002 extensibility milestone

- Added a directional command registry with legacy mappings and a live history display.
- Added independent visual models, directional artwork, sprite layers and configurable mobility.
- Added advancing multi-hit moves and an extension point for trusted move behavior.
- Added selectable stages, configurable camera and match rules, and a Studio configuration editor.
- Ported optional diagnostics and replay from the separate Engine 002 diagnostics branch.

See [CUSTOMIZATION_MATRIX.md](CUSTOMIZATION_MATRIX.md) for the remaining framework work.
