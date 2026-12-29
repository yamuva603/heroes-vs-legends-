# Roster move review

Run from hvl-engine with Node.

    node design/roster-showcase/build.mjs Fractured-Plains.html
    node --test design/roster-showcase/test.mjs tests/move-art.test.mjs

The first command packs a local game and Fractured-Plains-Moves.html. Use Training for actual travel, flight, grabs, branching, collisions and timing. The viewer loops the poses at half speed by default and illustrates an interception at a fixed distance. It has no opponent, physics or hit stop.

## Art handoff

The 304 clips cover all eight fighters, counting both of B's forms and alternate super clips. The corresponding 1,612 body file paths include poses shared across related moves. Keep the already registered sprite scale and idle anchor for each fighter. The mounts in compile.mjs are for Astrid's separate wing layer. Her body drawings alone do not include wings.

- Source files are in design/incoming under each fighter's ID. B uses the alter subfolder. Attack phases are ordered by suffix. A super uses its own name in lowercase with hyphens. Pulseforge uses his existing manifest and extended folder.
- compile.mjs returns a tick-by-tick plan, with the current tuned move lengths, phase boundaries, projectile angles, effect crops, anchors and layers. Preserve the original collision frames and gameplay move data when applying the picture fields. Keep source filenames used for strike alignment until after that step.
- paint.mjs reproduces the new eight-frame effect atlases. Each effects/atlas.json maps a name to cell width, height and anchor x and y, in four columns. Pulseforge has his own atlas format. The physical projectiles use opaque drawing in the preview. For permanent integration use a separate rendering flag for opacity. Keep pursuit exclusive to Lion Blade in gameplay.
- preview.mjs only replaces the display copies in the offline build. For permanent integration use actual projectile hit and block events for the last few dissipating frames. The preview infers them from adjacent render snapshots and can miss a skipped frame. B's lingering ground fire stays with the existing renderer. Avoid layering static effects over the new animated ones.
- No move length, reach, hit timing or mechanics changes requested. Check the catches on Claymore Toss and Sky Hunt, shoulder placement on Astrid's extreme poses and transitions between shared drawings in live play.

## Graphics comparison

From hvl-engine, pass the standalone roster preview to
`node design/roster-showcase/compare.mjs Fractured-Plains.html Graphics.html`.
Open Graphics.html in a desktop browser. Training starts with B and Guy at Tokyo Station.
Freeze a move and use 1 (current), 2 (480 × 270 retro), 3 (960 × 540 arcade)
4 (640 × 360 Retro+) or 5 (960 × 540 Retro+ Stable) to compare a single frame.
Step advances one tick. Stable keeps the scene and masks at native resolution
and lets the browser filter the final fit to the window to reduce shimmer.
Retro+ uses the fighter silhouettes and grounded contact strips to subdue the
scenery and deepen foot shadows. All alternate modes preserve the HUD and use CPU
pixel processing for review and may run more slowly on some machines.
