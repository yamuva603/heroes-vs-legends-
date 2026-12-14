# Guy — permanent default fighter

Character ID: `guy`. Guy is the permanent HVL default and mechanical regression fighter, not a disposable mannequin. Bald Black adult samurai, shirtless, charcoal loose pants, red sash, sandals, one katana and one crossbow. Balanced close/ranged fictional arcade combat. MVC2-inspired pixel art; consistent silhouette and proportions.

## Proposed art contract
- Transparent 256×256 source canvas, facing right, fixed ground anchor (128,256) subject to padding validation.
- Target standing world height 160 px; initial hurtbox 44×160 is provisional and must be fitted to actual art. Do not independently normalize poses. Separate visual effects and projectiles from body frames. 60 Hz simulation, frame durations in integer ticks.
- Engine 004 lab baseline hurtbox 44×100; original fighters 44×122, sprite scale 2.25. Guy's larger height is a proposed change, not verified gameplay tuning.

## Initial animation targets
Idle 6; forward walk 8; backward walk 8; dash 6; crouch 3; jump/land 8; light sword 5; heavy sword 8; kick 6; crossbow 6; block 3; hit 4; knockdown/recovery 8. Total 79 initial frames; expand from actual Studio artwork checklist. Concept board also proposes launcher, crouch and air attacks, blade rush and crossbow burst; these are concepts, not implemented moves.

## Production workflow
Approve standalone master pose, then each animation individually. Preserve anchors, scale and identity; validate visual contact against collision overlays, test both facings, input responsiveness, ground/air chains and projectile behavior in the existing engine. Keep Guy available in all future engine versions. Do not mark concept board as production-ready sprites. No runtime changes in this document.

## Stage direction
Lagos Market: colorful fabric and produce stalls, yellow danfo buses, market traders and spectators behind a clear combat lane, warm afternoon lighting. Separate parallax scenery, crowd animations and effects when producing assets.

## Ability pass art requests (2026-12)
Skyward Cut (623+HP, or Down-Toward+Special) and Veil Ambush (HP during Smoke Veil) ship with reused approved cels; these poses still need dedicated hand-drawn art, same 320×256 canvas and (144,236) anchor:
- **Skyward Cut rise**: airborne, katana sweeping from low-front to straight overhead (2 cels: blade at shoulder height, blade overhead). It currently holds `detail-launcher` while rising, then `detail-jump-rise`.
- **Veil Ambush emerge**: low lunge with the blade drawn across the body, smoke drawn as a separate effect, not on the body. It currently uses `detail-veil-settle` → `detail-windup` → `detail-strike`.
- **Crossbow recoil**: crossbow lifting after the shot. The crossbow special currently holds `detail-crossbow` for 16 ticks.
- **Kick chamber**: a high knee chamber for the long kick and the axe kick. Both currently borrow the light-kick `detail-knee` cel as their chamber.
