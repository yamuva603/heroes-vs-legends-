# Pulseforge attack art, second pass

The first pass is already in the game at f77793a. This folder contains the replacement art for review. Run the following from hvl-engine to build the playable preview and the separate frame viewer.

    node design/pulseforge-showcase/build.mjs Pulseforge-Showcase.html
    node --test design/pulseforge-showcase/test.mjs tests/move-art.test.mjs

Open Pulseforge-Showcase.html for Training or Pulseforge-Showcase-Moves.html to scrub each sequence. The viewer demonstrates a fixed-distance interception. The playable build uses actual projectile contacts.

## Art

- 306 transparent body drawings cover 33 moves and Fusion Drive. All face right at 320 × 256 with a ground anchor of [144, 236]. The final count removes five redundant poses from the first draft.
- manifest.json lists startup, contact and recovery counts in order. The fifth and sixth drawings in a phase live in extended/ because the intake page only handles four.
- The 12 effect atlases contain 104 frames, four columns each. Read the frame sizes and anchors from the manifest. Earlier single-image effects remain for compatibility. Avoid stacking them with the animated replacements.

## Integration for Claude

- Use design/pulseforge-showcase/exposures.mjs for the per-tick image, atlas crops and layer anchors after applying live tuning. Copy the visual fields onto the existing frames in core/move-art.mjs. Preserve source geometry, was, hit windows and all collision data. The preview supplies separate display copies only. Do not use those copies for simulation.
- Use piston-cycle:super for Fusion Drive. Keep Piston Cycle separate. Pulse Blast rises vertically and Pulse Beam extends from both hands. Suppress the old beam, generic ability overlays and static cues where the new layers take over.
- Reactor Burst uses the flight atlas loop at the current offset, speed and hitbox. On hit or block, play collapse once at contact, including point-blank shots. The preview observes render snapshots. For permanent integration trigger it from actual projectile contact so skipped render ticks cannot hide it.
- No move length, hit frame, reach, gameplay code or fighter scaling change is requested. Movement and reaction art are unchanged.
