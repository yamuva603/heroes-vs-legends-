# Myths & Mayhem — HVL Engine 004 Combat Refinement

**Myths & Mayhem** is the public game title. `HVL` remains the internal engine
and repository codename.

Open the offline build to start **Combo practice**. See [COMBAT_REFINEMENT.md](COMBAT_REFINEMENT.md) for lesson inputs, mechanical changes, and verification.

For contributors and AI agents, start with [AGENTS.md](AGENTS.md), then read
[AI_CONTEXT.md](AI_CONTEXT.md) and [CONTRIBUTING.md](CONTRIBUTING.md). The
[repository guide](docs/REPOSITORY_GUIDE.md) maps the source, tests, data, and
build tools without requiring a directory reorganization.

See [FOUNDATION.md](FOUNDATION.md) for the Engine 003 controls, configuration fields and examples.

The Studio continuation adds portable asset packages, named project snapshots, development fighter templates, artwork checklists and a performance overlay. See [STUDIO_GUIDE.md](STUDIO_GUIDE.md), [ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md) and [ENGINE_ACCEPTANCE.md](ENGINE_ACCEPTANCE.md).

Generate a portable project from the engine folder with `node pack-project.mjs HVL-Project.json`. Add `--examples` to include the development roster and Hangar Annex.

In **Studio → Configuration editor**, select **Load examples**. Return to Play and select **Pulseforge Heavy**, **Sky Courier (development)** or **Hangar Annex**. Heavy's forward, back and down-forward with HP demonstrate directional commands.

See [SCHEMAS.md](SCHEMAS.md), [EXTENSIONS.md](EXTENSIONS.md), and [CUSTOMIZATION_MATRIX.md](CUSTOMIZATION_MATRIX.md).

Open the offline HTML build with Edge or Chrome. The arcade start screen lets you choose Versus, Practice, Team Practice or Team Versus, select both fighters and teammates, and choose a stage before entering the match. Use **Main menu** to return to setup, or **Studio** to import PNGs, review frames, and edit sprite anchors or stage placement. Use **Export JSON** for a portable project copy. Browser storage is scoped to the current origin or local file.

## HVL branch naming

The active integration branch is `hvl-engine-004-team-combat`. New commits for
this project use the `HVL:` prefix, and generated builds use `HVL-` filenames.
The old Astrid-named branch is retained as history; use the HVL branch for
future pushes and pull requests.

## Source workflow

Use Node.js 22 or newer. There are no dependency installs.

    node preview.mjs
    node --test tests/*.test.mjs
    node tests/browser.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
    node pack-offline.mjs HVL-Engine-003-Foundation-Play.html

Open http://127.0.0.1:8080 for the source development server. Its embedded offline counterpart runs without Node. The game shows the current controls. WASD and U/Y/J/K are player one. Arrow keys and NumPad are player two. Optional controller input uses common standard-layout gamepads.

If Node.js is unavailable, run `powershell -ExecutionPolicy Bypass -File
serve.ps1` and open `/tests/web/` for the browser test runner or `/` for the
source game. The runner is intentionally separate from the generated offline
build so it can report individual test failures.

## Architecture

Native browser ES modules and Canvas 2D are the initial runtime. TypeScript remains a reasonable migration once the shared schema stabilizes. Plain ES modules remove the bundler and build steps for this first milestone. The fixed-tick engine has no DOM dependency. Canvas and audio consume state and events. Character and stage settings are shared between the game and Studio.

The simulation uses 60 Hz ticks and a single stage coordinate system. Fighter Y is positive downward relative to the ground. Sprite anchors are pixels inside the source frame and scale applies to the whole character. Facing mirrors both render offsets and collision rectangles. Sprites, hitboxes, hurtboxes, and pushboxes have separate data. Camera motion affects rendering only.

Copy the stage and character examples under templates or use project.json as a complete example. Art in the two starter atlases comes from the supplied approved Native 008 crops, including identified provisional pose mappings. No Ikemen assets or runtime code are required. Character and stage additions live in the project data.

See ENGINE_STATUS.md for coverage and HANDOFF.md for art production.
# Engine 002 diagnostics

Open **Gameplay diagnostics** in Play to record, annotate, export and replay a match. See [DIAGNOSTICS.md](DIAGNOSTICS.md) for the report fields, video capture, and test commands.

