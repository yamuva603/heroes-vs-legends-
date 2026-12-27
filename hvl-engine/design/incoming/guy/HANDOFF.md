# Guy move art

115 right-facing body frames use the existing 320 × 256 canvas and [144, 236] anchor. The 36 attacks include the six runtime mediums. Ghost Cross has a separate set of four drawings.

## Wiring notes for Claude

- Resolve the original Guy with `withMediumNormals` and `alignStrikes` before substituting the drawings. Strike alignment currently checks the old filenames. Preserve the resolved geometry, including every frame-specific hitbox, and keep normalArt from overriding the new files.
- Use the intake phase splits. Overhead has two startup drawings. Twin Cut, Reed Vault and Ghost Cross have two contact drawings. Preserve both hit windows on each two-hit move. Keep existing movement, anchors, projectile offsets, durations and reach.
- Use Twin Cut timing for Ghost Cross. Select the ghost-cross frames only while Guy's finisher is active. The normal Twin Cut keeps its own art.
- Use the separate bolt (anchor [20,8]) and sky-bolt (anchor [20,16]) visuals on the current projectiles. Sky Bolt flies down and forward.
- Optional contact layers use ascending on Rising Slash [52,220], descending on Falling Slash [0,160], veil-edge on Veil Cut [-75,158] and ghost-cross on Ghost Cross [12,158]. Avoid double drawing the existing ability trails. No impact sparks, dust or screen effects are included.

The offline review build keeps the resolved gameplay data and swaps drawings locally. The source project remains available for your integration. No gameplay changes requested.
