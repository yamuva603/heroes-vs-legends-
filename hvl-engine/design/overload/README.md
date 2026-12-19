# Overload · 2D motion pass

All 40 authored clips in `guides.json` are provisional pixel art. Each entry lists the Y Bot clip, sampled frame, joint locations and duration of every drawing. The original design sheet and profile stay here as references. The Blender source remains in `3d-models/overload` at the root of the game repository.

## Rebuilding

Run these commands from `hvl-engine` with Node 24.

```sh
node design/overload/build.mjs ../../../outputs/Overload-poses.png
node validate-overload-assets.mjs ../../../outputs/Overload-sheets
node --test tests/overload.test.mjs
node pack-character.mjs overload ../../../outputs/Overload-fighter.json
node pack-offline.mjs ../../../outputs/HVL-Overload.html
```

The first command replaces Overload's PNGs, generated guide manifest and animation records in `project.json`. Save hand edits separately before rebuilding. The second checks every generated PNG and exports a self-contained Review.html, 40 transparent strips and a manifest. The game loads individual cels from `assets/overload`. Each uses a 440 × 340 canvas, ground at (220, 280), scale 1, and integer durations at 60 ticks per second.

## How the motion works

1. Map a state in `design/poses/clips.json`. The 40 mappings use the same Motion Studio library as Pulseforge Reactor. The source is the existing Blender export in `design/poses/joints.json`.
2. Sample the move's startup, active and recovery phases in `build.mjs`. Preserve their exact tick totals. Remove vertical travel already handled by the game. The reference skeleton is 149 pixels tall before adding hair and boots.
3. Draw at native resolution with `paint.mjs`. It draws each pose from joint coordinates using a shared palette and costume. The sword arm, low wind-up, visible knee, planted footwear, rising Pulse Blast and forward projectile release include deliberate 2D corrections. The energy blade retracts for close thrusts and disappears when both hands guard, throw or cast.
4. Inspect a state in Review.html. Toggle the guide to see the original sampled bones. Toggle the attack box to see the base melee rectangle during contact. The viewer loops clips in place and excludes world travel, projectiles, camera and game effects. Use The Lab → Training for those.
5. Verify the actual commands against both facings in `tests/overload.test.mjs`. The engine supplies six retimed medium attacks from the heavy drawings, giving 28 attacks in play. Movement, damage and hit timing still come from the existing fighter. A new costume needs a new drawing pass, and a new move may need a new clip or contact adjustment.

## Two-handed cut preview

Run `node design/overload/preview-cut.mjs ../../../outputs` to generate Overload-cut.html and the animated PNG. This provisional 22-tick swing includes a matching guard at both ends. It uses manually posed arms and legs, a narrower build, a fixed front boot and a rear heel pivot. It has no game registration. Its new reach still needs to be matched to gameplay before integration.

## Selection portrait

The close-up in `assets/portraits/overload.png` was generated separately with the full-body design and profile as references. The exact prompt follows.

> Use case: identity-preserve. Asset: one square character selection portrait for a pixel-art fighting game. Reference 1: the original full-body Overload costume and face. Reference 2: his profile. Compose a square tight close-up head and shoulders only, hair occupying upper quarter, red eyes at 46% height, stern clean shaven face fills the middle, sharp jaw, turning three-quarters to viewer right, facing into the fight. Black spiky hair with distinct crimson streaks, red eyes, scarlet upturned collar, silver blade-like shoulder guards, black tunic, glimpse of bright red chest reactor at bottom edge. High-contrast late 90s arcade pixel art, distinct stepped pixel clusters, sharp black ink, sculpted shadows, silver highlights, no blurs. Deep burgundy to black graphic background with two subdued diagonal scarlet brush streaks. Full bleed square. No text, frame, logos, lettering, extra objects or panels. Face is the main focus, no full body.
