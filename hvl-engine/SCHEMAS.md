# Extensibility schema v1

Example shared registry entry and frame reference are `"assets":{"atlas":{"source":"assets/pulseforge.png"}}` and `"image":"asset:atlas"`. Portable packages use schemaVersion 1, type, data and assets. See [ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md).

Engine 001 projects with no schemaVersion load with compatibility defaults. Studio writes schemaVersion 1 on save or export. The default project keeps the original fighters and stage.

| Section | Fields |
| --- | --- |
| Project | characters, primary stage, optional stages, rules, and universal commands. IDs must be unique. |
| Character | Keep baseline gameplay fields in project.json. Optional mobility accepts airAcceleration, terminalVelocity, dashMultiplier, dashDuration and landingDuration. Durations are whole ticks. |
| Visual model | visualModel selects an entry in visualModels. A model can override scaleX, scaleY, offset, animations, left and right. Directional artwork is already oriented. Ordinary clips mirror. Model scale multiplies the usual scale. |
| Clip and frame | frames, loop, zero-based loopFrom. Each frame has image, anchor, ticks, and optional crop, offset, rotation in degrees, and ordered layers. Layers use the frame fields without ticks. |
| Collision | Default hurt and base animation frame boxes use world units. Model clips are sampled separately. Visual transformations and frame timings leave gameplay collision unchanged. |
| Move | Base frame data plus advance in world units per tick, optional behavior name and windows as ordered half-open ranges inside the active span. Each window can hit once. An earlier hit can enable existing hit-confirm cancels. |
| Command | buttons, action, optional move, posture, state, direction, motion, absolute, window, buffer, priority, anyButton, exclusive and resetOnStart. |
| Stage | id, name, width, ground, spawn, palette, optional layers and camera. Layers accept image, or color with width and height. Set x, y, parallax, scale and foreground independently. |
| Camera | minZoom, maxZoom, margin, neutralDistance, smoothing, zoomSmoothing, verticalTracking, verticalLimit and shake. |
| Rules | seconds, damageMultiplier, comboWindow, comboDecay and minimumComboScale. Training options remain in Match setup. |

Commands use numpad notation with 5 neutral and 6 forward. Absolute commands interpret 6 as screen right. A motion matches an ordered subsequence of direction changes within its tick window. A chord requires same-tick button edges. Higher priorities win, with character entries preceding universal entries on ties. Posture is checked when consuming the buffered input.

Assets can use paths relative to the app or inline image data. Exported sections keep their asset references. Ship referenced PNGs alongside transferred packages. The offline packer embeds the shipping project's images.
