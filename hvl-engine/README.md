# Myths v Legends · Browser engine

[**Play locally**](../README.md) · [Testing guide](TESTING_GUIDE.md) · [Contributing](CONTRIBUTING.md) · [Sprite intake](design/incoming/README.md)

The source on `myths-v-legends-v2` powers the **Fractured Plains** title screen. The internal engine is HVL. Use the [repository root](../) for the Windows launchers and Node commands.

## Work from this folder

With Node.js 22.3 or newer run `node preview.mjs` here. Open [the game](http://127.0.0.1:8080/) or [the browser tests](http://127.0.0.1:8080/tests/web/). To package an offline copy from this folder run `node pack-offline.mjs ../HVL-Play.html`.

Read [AGENTS.md](AGENTS.md), [AI_CONTEXT.md](AI_CONTEXT.md) and the [repository map](docs/REPOSITORY_GUIDE.md) before changing the game. The [Studio guide](STUDIO_GUIDE.md), [asset guide](ASSET_MANAGEMENT.md) and [sprite standard](docs/SPRITE_STANDARD.md) cover content production.

## Studio and packages

Choose **Studio** to edit fighters, frames and stage data. Save locally or use **Export JSON** for a portable copy. Browser storage is scoped to the current origin or local file.

Generate a portable project with `node pack-project.mjs HVL-Project.json`. Add `--examples` to include the development roster and Hangar Annex. The normal play menu offers Tokyo Station.

See [SCHEMAS.md](SCHEMAS.md), [EXTENSIONS.md](EXTENSIONS.md), and [CUSTOMIZATION_MATRIX.md](CUSTOMIZATION_MATRIX.md).

## Architecture

Native browser ES modules and Canvas 2D are the initial runtime. TypeScript remains a reasonable migration once the shared schema stabilizes. Plain ES modules remove the bundler and build steps for this first milestone. The fixed-tick engine has no DOM dependency. Canvas and audio consume state and events. Character and stage settings are shared between the game and Studio.

The simulation uses 60 Hz ticks and a single stage coordinate system. Fighter Y is positive downward relative to the ground. Sprite anchors are pixels inside the source frame and scale applies to the whole character. Facing mirrors both render offsets and collision rectangles. Sprites, hitboxes, hurtboxes, and pushboxes have separate data. Camera motion affects rendering only.

## Diagnostics

Open Gameplay diagnostics in the training panel to record, annotate, export and replay a match. See [DIAGNOSTICS.md](DIAGNOSTICS.md) for report fields and video capture.

