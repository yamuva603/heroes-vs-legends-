# Customization matrix

1 means Studio. 2 means configuration. 3 means registered module. 4 means engine changes required. 5 means unimplemented.

| Capability | Status | Runtime and remaining work |
| --- | --- | --- |
| Fighter stats and roster | 1, 2 | Studio Configuration editor, project.json and demo.mjs. Identity metadata has no dedicated display. |
| Models, scaling, layered and directional art | 1, 2 | core/render.mjs. Heavy and Courier in demo.mjs. Palette swapping and skeletal support are open. |
| Variants and backups | 1, 2, 5 | app.mjs and STUDIO_GUIDE.md cover named snapshots, property reset, duplication, session undo and section-level comparisons. Fine-grained diffs and revision promotion remain open. |
| Input and commands | 1, 2 | core/commands.mjs, app.mjs and FOUNDATION.md cover charge, release, hold, sequential and chord commands, device maps and debugging. |
| Movement | 1, 2, 4 | core/movement.mjs and demo.mjs add timed abilities with costs and use limits. Running and variable-length hops need further runtime support. |
| Moves, behaviors and cancels | 1, 2, 3, 4 | Timed state events, conditioned cancels and move hooks are available. General state graphs, armor and cinematic supers remain open. |
| Collision and animation | 1, 2, 4 | Multiple hit and hurt regions, masks, region invulnerability, independent model playback, speed and reverse. Pushbox groups, clip queues and graphical editing remain open. |
| Stage and camera | 1, 2 | Select the Hangar Annex example. Alternate platforms and scripted sequences are open. |
| Effects, audio, HUD and AI | 1, 2, 4, 5 | Event effects, sample cues and basic deterministic sparring work. Full theme editing, music control and advanced AI are open. |
| Rules and modes | 1, 2, 5 | Rules editor and local/training. Multi-round and arcade flows remain open. |
| Teams and assists | 1, 2, 5 | Optional local teams have tag, replacement, a melee assist, reserve recovery and elimination. Assist vulnerability, alternate assist selection and combined supers are open. |
| Diagnostics | 1 | Record, export, mark, replay, and video in Play. See DIAGNOSTICS.md. |
| Asset validation and transfer | 1, 2, 5 | core/assets.mjs supports stable asset IDs, portable project and fighter packages, audits and rename. Use image: asset:atlas. tests/studio.test.mjs covers round trips. Font and portrait rendering, visual similarity analysis and complete media audits remain open. |
| Artwork checklist and templates | 1, 2 | core/content-tools.mjs generates required art from active gameplay configuration and seven fighter templates. See ANIMATION_PIPELINE.md and tests/studio.test.mjs. |
| Platforms | 2, 5 | Browser app and offline HTML. Desktop packaging, networking and rollback are open. |
