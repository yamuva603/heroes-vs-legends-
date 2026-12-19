# Overload · Arcade swordsman

The playable fighter uses the six approved [Tokyo Station drawings](arcade-study.md) with supplemental poses from five transparent sheets. The game reuses 44 drawings across 40 states. The signature, command inputs, damage and startup timings carry over. Heavy punch now performs Crimson Slash. Its active rectangle extends 182 game pixels forward to the sword tip. Check spacing on either side in Training.

## Rebuilding the playable art

From `hvl-engine`, run `node design/roster/overload-astrid.mjs` to install the pose maps for both Overload and Astrid. Run `node validate-overload-assets.mjs --details` to inspect alpha bounds, ground alignment and atlas crops. The [art prompts](../roster/OVERLOAD-ASTRID.md) describe the supplemental drawings and portraits.

The state maps in the installer document shared poses, including throw directions and portions of aerial attacks. The engine retimes heavy animations for the medium buttons. All clips remain provisional for play balance.

## Historical rig study

The Y Bot joint samples in `guides.json` and the old paint scripts are design references. `node design/overload/build.mjs ../../../outputs/Overload-poses.png` writes a gallery and a separate study folder beside it. It no longer changes the playable project or live sprites.

## Two-handed cut preview

Run `node design/overload/preview-cut.mjs ../../../outputs` to generate Overload-cut.html and the animated PNG. This provisional 22-tick swing includes a matching guard at both ends. It uses manually posed arms and legs, a narrower build, a fixed front boot and a rear heel pivot. It has no game registration. Its new reach still needs to be matched to gameplay before integration.

## Selection portrait

The close-up in `assets/portraits/overload.png` was generated separately with the full-body design and profile as references. The exact prompt follows.

> Use case: identity-preserve. Asset: one square character selection portrait for a pixel-art fighting game. Reference 1: the original full-body Overload costume and face. Reference 2: his profile. Compose a square tight close-up head and shoulders only, hair occupying upper quarter, red eyes at 46% height, stern clean shaven face fills the middle, sharp jaw, turning three-quarters to viewer right, facing into the fight. Black spiky hair with distinct crimson streaks, red eyes, scarlet upturned collar, silver blade-like shoulder guards, black tunic, glimpse of bright red chest reactor at bottom edge. High-contrast late 90s arcade pixel art, distinct stepped pixel clusters, sharp black ink, sculpted shadows, silver highlights, no blurs. Deep burgundy to black graphic background with two subdued diagonal scarlet brush streaks. Full bleed square. No text, frame, logos, lettering, extra objects or panels. Face is the main focus, no full body.
