# Guy implementation and art handoff

The original provisional implementation is described below. See [Guy arcade combat polish](GUY_COMBAT_POLISH.md) for the current runtime and build instructions.

Guy is the default for both slots in a fresh browser and the default Studio selection. Existing projects keep their saved assets and authoring tools. The Bolt and Cinder practice lessons are still selectable. Use Training for Guy versus Guy, or choose Local versus for a second player.

- **Ground chain** · U → J → Y. **Launcher** · S+Y → W → U → J. **Crossbow** · H or quarter-circle forward plus an attack. Hold away and press Shift to backdash. A neutral-separated double tap works for either dash.
- All 14 attacks have dedicated startup, active and recovery cels. Active collision regions for sword attacks follow the authored blade from handle to tip. Kick collision covers the extended foot. Generic body regions and state overrides are separate from rendering scale. Crossbow bolts are separate assets and entities.
- The transparent 320×256 cels share a fixed 144×236 anchor. The canvas was widened for sword reach. Grounded feet use the same baseline, and the generator rejects edge clipping. Guy's standing silhouette is about 165 world pixels. The 1.31× close camera shows it at approximately 216 pixels on the 540-pixel arena. Guy renders at native source resolution with smoothing on zoom.

## Recording review

The two session JSON files contain 1,211 and 1,654 ticks and 14 and 24 successful attacks. Horizontal speeds peaked at 9 and 8 world pixels per tick across the two fighters. Player 1 reached approximately 114 and 113 world pixels above ground. The supplied 960×540 video shows a roughly 140-pixel standing fighter and substantial unused space between the fighters and the HUD. The yard camera and taller Guy cels increase close-range readability while the camera tracks upward during jumps. Human input and appearance acceptance remain open.

## Art status

The branch contains 105 provisional native-resolution cels and the separate bolt. No unrelated legacy fighter frames are substituted. The exact supplied Guy reference image could not be located in the workspace, downloads, or the design commit. The generated high-detail reference is a separate art direction preview. Its sword details and per-cel silhouette need cleanup before animation production. A polished matching set for every clip remains open.

Run node build-guy.mjs with an optional individual PNG output directory. Run node pack-guy.mjs with an output directory for the portable character and preview. Run node pack-offline.mjs with a path for the playable HTML. See [design/GUY.md](design/GUY.md) for the original character and visual constraints.
