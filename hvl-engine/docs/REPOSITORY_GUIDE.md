# Repository Guide

Start at the [repository root](../../README.md) for Windows launchers and Node commands.
The paths below are relative to `hvl-engine/`, the browser game's source folder.
The historical [Native 008 archive](../../archive/native008/) is outside that folder.

## Directory map

```text
core/       DOM-free simulation, movement, collision, rendering, AI, diagnostics
tests/      Node unit tests, browser integration checks, and the no-Node runner
assets/     Approved character and stage source art
templates/  Development examples for Studio/project customization
design/     Character design briefs and art requirements
docs/       Character sheets and contributor-facing reference material
```

## Root file map

| Files | Purpose |
| --- | --- |
| `index.html`, `app.mjs`, `style.css` | Browser shell, menus, Studio, HUD and input wiring |
| `menu.mjs` | Title menu, hexagon character select and stage select |
| `project.json` | Current portable roster, stage, move and asset configuration |
| `core/*.mjs` | Gameplay systems; keep these independent of the DOM |
| `tests/*.test.mjs` | Automated gameplay and schema coverage |
| `tests/browser.mjs` | Edge/Chromium integration checks |
| `tests/web/` | Browser-only test runner and Node-module shims |
| `build-local-playable.mjs` | Generates the offline playable HTML |
| `serve.ps1` | Serves the source tree without Node.js |
| `pack-project.mjs` | Writes a portable project JSON package |
| `pack-offline.mjs` | Embeds source into an offline HTML build |
| `validate-project.mjs` | Checks project schema and referenced assets |
| `README.md` | User-facing entry point and controls |
| `AGENTS.md`, `AI_CONTEXT.md` | Agent handoff and repository constraints |
| `CONTRIBUTING.md` | Branch, test, and pull-request workflow |

## What belongs in a pull request

Commit source, tests, approved art, and documentation. Do not commit local
build output, downloaded ZIPs, browser profiles, credentials, or temporary
asset-cutting directories. Deliver generated builds separately from the source
PR when a playable artifact is requested.
