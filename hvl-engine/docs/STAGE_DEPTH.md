# Why fighters looked pasted on, and what fixes it

Measured on every stage at commit `53cc48b`, then tested by building the Fractured Plains stage (`core/plains-scene.mjs`).

## Causes, biggest first

1. **Scale.** Fighters filled about a third of the screen height. The place was bigger than the fight.
2. **No ground plane.** The floor was a flat picture sliding sideways at one speed. Real floors slide faster the nearer they are to the camera.
3. **One sheet.** Scenery scrolled and zoomed together with the fighters, so a closer camera enlarged a picture instead of entering a space. Frozen Lake has moving layers, but they all still zoom together.
4. **Two art styles.** The fighters are clustered pixels with dark outlines and a clear light side. The painted stages are smooth shapes with no outline and no light side. The characters are not the problem. Their finish is the one to match.

Lighting, haze and colour grading were not the cause, so more filters will not help.

## What the new stage does

- Every plane has one number, `near`: 0 is the sky, 1 is the fighters' line, above 1 is in front. It drives scrolling, zoom and the lift on a jump.
- The plaza is drawn a row at a time in perspective, so it slides correctly under the feet.
- All art comes from one painting with one light: low sun on the right, plum shadows to the left.
- `stage.camera` frames the fighters larger. Width, starting places, hit areas and move timing match the other stages.

## Holding still

`core/steady-camera.mjs` keeps `camera.maxZoom` as the resting view on every stage. Draw circles as circles: painted stages are shown at one scale both ways. At rest the life bars cover roughly the top 140 px of a 540 px picture, so keep moons and signs below that.

## Building the next one

A stage opts in with `backdrop.scene`; see `SCENES`. The other stages still use the old path unchanged. Each needs one painting in the fighters' style, with these on clean backgrounds:

- sky and far scenery, at least 2100 px wide
- two or three separate middle objects, with whole outlines
- one front object

Drawing the planes separately saves cutting them out of a finished picture. Frozen Lake is the best next candidate: the lodge, the crowd and the pines already exist as separate pieces.
