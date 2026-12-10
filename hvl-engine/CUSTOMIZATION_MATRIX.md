# Customization matrix

1 means Studio. 2 means configuration. 3 means registered module. 4 means engine changes required. 5 means unimplemented.

| Capability | Status | Runtime and remaining work |
| --- | --- | --- |
| Fighter stats and roster | 1, 2 | Studio Configuration editor, project.json and demo.mjs. Identity metadata has no dedicated display. |
| Models, scaling, layered and directional art | 1, 2 | core/render.mjs. Heavy and Courier in demo.mjs. Palette swapping and skeletal support are open. |
| Variants and backups | 1, 2, 5 | Named models, clone, section import/export, and session undo. Inheritance and a comparison UI are open. |
| Input and commands | 1, 2, 5 | core/commands.mjs covers direction, motion subsequences, chords, timing, priority and posture. Charge, release, button sequences and device remapping are open. |
| Movement | 1, 2, 4 | core/engine.mjs and heavy/aerial examples. Air dash, double jump, running, short hops and mobility resources require implementation. |
| Moves, behaviors and cancels | 1, 2, 3, 4 | demo.mjs and EXTENSIONS.md. Armor, cinematic supers, block and whiff cancels and general state graphs are open. |
| Collision and animation | 1, 2, 4 | Existing world-space overrides and boxes, transforms and clip playback. Multi-box collision, masks, frame events, and generic state priorities are open. |
| Stage and camera | 1, 2 | Select the Hangar Annex example. Alternate platforms and scripted sequences are open. |
| Effects, audio, HUD and AI | 4, 5 | Baseline presentation and dummy run. Custom event assets, audio cues, game themes and fighter AI are open. |
| Rules and modes | 1, 2, 5 | Rules editor and local/training. Multi-round and arcade flows remain open. |
| Teams and assists | 5 | Roster metadata exists. Tag, assist, reserve recovery and elimination are open. |
| Diagnostics | 1 | Record, export, mark, replay, and video in Play. See DIAGNOSTICS.md. |
| Asset validation and transfer | 1, 2, 5 | Schema checks, PNG input and section import/export. Automatic asset bundling for arbitrary sections and a full asset auditor are open. |
| Platforms | 2, 5 | Browser app and offline HTML. Desktop packaging, networking and rollback are open. |
