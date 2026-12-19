# Astrid

## Current arcade artwork

The game uses 38 hand-registered drawings across 40 states, plus the three existing spear projectile cels. The spear leaves her hand on the projectile spawn tick. Ground sweeps, airborne casts and Starfall Dive have dedicated poses. The [pose map](design/roster/overload-astrid.mjs) preserves the per-frame hit and hurt regions and lists all shared drawings. Run `node validate-overload-assets.mjs` to check both fighters. The earlier cutting and installation scripts below describe historical art passes.

## Original design notes

Astrid is the Legend roster fighter: a deliberate, mid-range spear user with strong low control and a meter-gated aerial stance.

`B`/signature activates `ascension` for 105 simulation frames at a cost of 40 meter. During that state, vertical steering is enabled and `wingspear` is available as a flight-only overhead knockdown. The engine clears flight immediately when Astrid is hit, keeping the defensive ability counterable.

`236+LP` throws a separate duckable Celestial Spear projectile with its own spear sprite. Grounded normals, low attacks, launch, throws, aerial normals, reaction states and recovery are all authored in the same schema as Guy, Pulseforge and Vera.

The current art set is transparent, fixed-anchor PNG arcade art cut from the supplied 4×3 sheets. The cleanup pass removes colored composite halos and neighboring-cell fragments, including the prone frame. Astrid is calibrated to `scale: 0.84` beside Guy and uses a single stable idle cel so the camera does not read a false size change. Spear and wing energy are rendered as engine effects, not baked into the base body cels.

The reusable cleanup tools are `../cut-astrid-sheets.cjs` for a fresh source-sheet cut and `../reclean-astrid-assets.cjs` for a safe repeat pass over already-cut PNGs. The latter is intentionally separate because it does not alter the supplied source sheets.

## Feel pass 1

`astrid-feel-config.cjs` (re-runnable, guarded by `astridFeelVersion`) tightens Astrid after a recorded training session showed her as the slowest, stiffest fighter. Walk speed is 5 (was 3.8) with acceleration 3 and friction 3. Standing normals are 17/21/16/22 frames (were 21/30/21/34), with hit stun reduced by the same amount as recovery so frame advantage is unchanged and no heavy links into itself. Light normals chain into heavies and the spear throw, heavy punch and heavy kick step forward, crouch heavy punch lunges like Guy's and Vera's launchers, and crouching poses use a lower hurtbox.

The CPU (`core/smart-spar.mjs`) now has Astrid routes: spear pokes at range, periodic spear throws, jab/kick/launcher mixes up close, and heavy-punch, heavy-kick and crouch-launcher combo styles. Her idle stays a single stable cel (see above), and attacks still hold the ready pose for wind-up and recovery until dedicated sprites exist.

## Art pass 1: consistent scale and idle

The original cutter (`cut-astrid-sheets.cjs`) rescaled every frame on its own to fit a 272x226 box, so her body ranged from 0.68x to 1.35x between poses and slid sideways with the spear. `cut-astrid-uniform.py` re-cuts both source sheets at one scale (0.68), anchors each frame on her body mass at x=112 (so a forward spear no longer shifts her), and sets her feet on row 236. `make-astrid-idle.py` builds a 4-frame breathing idle from `ready-alt.png` (feet fixed, chest and head rise up to 2px). `astrid-art-config.cjs` applies the anchors, makes every ground attack start and end on the idle stance instead of the wide-stance `ready.png`, and installs the idle (re-runnable, guarded by `astridArtVersion`).

Known art limit: the two source sheets are drawn in different armor styles (the ground sheet has bare thighs and a dark steel spear; the air and reaction sheet has full leg plate and a blue and gold spear). Scale and anchoring are now consistent, but matching the style needs the ground poses redrawn in the plated style or the reverse.

## Combat pass 1: spear throw, low sweep, uncropped art

Several source poses were cut off where a spear crossed a cell edge in the sheets, because the cutter assigned each figure to a fixed grid cell. `cut-astrid-uniform.py` now finds each figure as a whole piece across the sheet, so spear tips and butts are recovered (`thrust-low` regained 33px of spear, `wide` 25px), on a 304px canvas anchored at x=120. `make-astrid-spear.py` draws the thrown spear (blue shaft, gold bands, steel blade, glow and trail; three shimmer frames). `astrid-combat-config.cjs` (re-runnable, guarded by `astridCombatVersion`) gives the spear throw a real draw-back, release and follow-through (it was a single one-tick pose), builds the low spear sweep from crouch, spear swung back, a floor-level kneel and a follow-through with a swing trail, matches hit box reach to the drawn spear, uses the pose that matches each crouching light attack's hit height, and turns on `smoothSprites` so her detailed art is no longer drawn with hard nearest-neighbor edges.

Remaining art need: in-between drawings for the normals (they still start and end on the idle stance with one attack pose) and a two-pose walk cycle.

## Combo routes

Five verified routes live in `combo-recipes.mjs` (they appear in the in-game combo list and `tests/arcade-combos.test.mjs` runs each one from both sides). `236` is down, down-forward, forward.

1. **Spearline Pressure**: LP, LK, HP, 236+LP. A ground chain into the spear throw.
2. **Low Spear Sweep Chain**: Down+LP, Down+LK, Down+HK. Low chain into the spear sweep knockdown.
3. **Sky Pillar Air Cascade**: Down+LK, Down+HP launcher, jump, air LP, air LK, air HK knockdown.
4. **Long Reach Cancel**: LK, HK, 236+LP. Mid-range kicks into the spear throw.
5. **Ascension Wing Finish** (40 meter): Down+HP launcher, jump, air LK, Signature (Ascension), then air HP for Wingspear once flight starts.

Route 5 needs two data changes: air LP and air LK can now cancel into Ascension on hit, and air LK hit stun is 32 (was 18), because Ascension (8 ticks) plus Wingspear (7 ticks) otherwise lands after the opponent's stun ends and resets the combo. The combo test gained an optional `wait` field so a step can start after flight begins. The old Astrid recipes were replaced because two duplicated each other and "Ascension Wing Route" never used Ascension.
