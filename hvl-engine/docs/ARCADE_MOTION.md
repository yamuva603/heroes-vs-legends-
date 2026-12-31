# Arcade motion

One set of rules for the camera, the stages, movement and the bodies. The aim is a fight that moves together: a super jump throws the body, the camera follows, the floor drops out of view and there is a real place up there. The reference is the camera, jump arc and staging of late-90s arcade tag fighters. Copy the behaviour, never their art or characters.

All lengths are stage pixels: a fighter is about 178 tall and the screen is 960 x 540.

## The jump

| | Height of the feet | In the air | Camera |
|---|---|---|---|
| Short hop | 45-65 | 22-30 ticks | does not move |
| Jump | 130-160 | 40-48 ticks | rises a little, floor stays in view |
| Super jump (down, up) | 390-430 | 66-80 ticks | follows all the way, floor leaves the screen |

- Rise fast, hang briefly at the top, fall faster than you rose. Never floaty.
- The engine sets `a.soaring=true` when a super jump leaves the ground and deletes it on landing. Camera, body and effects may read it. Nothing outside the engine writes it.
- Hit stun, block stun, hit stop, damage and recovery after being hit are already tuned and approved. They do not change.

## The camera

- The size of the view (`camera.maxZoom`) does not change on a jump. The whole picture slides as one solid piece and never stretches.
- It follows the highest fighter who is still in the fight, eased so it neither jerks nor lags behind far enough to lose them.
- A fighter who is out of view gets a marker at the screen edge: which player, and where.
- It never shows anything above the painted heights. The limit is `zoom*(paintedTop+ROOF)-ground`.

## The heights

- `core/stage-heights.mjs` adds `ROOF` (320) stage pixels over each picture. The seam must not show.
- What is up there belongs to that place, and reads in half a second as somewhere different from the floor: big shapes, few of them, clear outlines. No empty gradients.
- At least one large thing up there moves by itself. Movement is a pure function of `state.tick`.
- The life bars cover the top 100 px of the screen. The highest view shows about the full 320.
- Match the finish already in the picture: same light side, same palette, same pixel size.

## The body

- A jump is four shapes, chosen by vertical speed and not by a clock: push-off (stretched), rise, top (gathered or rolling), fall (reaching down). Landing squashes and recovers.
- Super jumps and forward or backward jumps roll or twist. Attacks, blocks, hits and falls never do: the drawing is upright and exact whenever a blow can connect.
- Only existing drawings are used. New drawings are listed for the character artist, not faked.
- The contact shadow is one dark, simple shape on the floor under the feet. It gets smaller with height and stays on the floor.

## Rules for the code

- Simulation (`core/engine.mjs`, `core/arcade-rules.mjs`) is deterministic: no clocks, no `Math.random`, plain copyable state. Rollback and online play depend on it.
- Drawing never writes to the match.
- A frame must stay under 16 ms. Paint once, then reuse.
- Tests describe behaviour. When a rule above changes what a test expected, change the test to the new rule and say so. Never loosen one just to pass.

## Who owns what

| Part | Files |
|---|---|
| Camera | `core/steady-camera.mjs`, `core/render.mjs`, `tests/steady-camera.test.mjs` |
| City heights | `core/heights-city.mjs`, `tests/heights-city.test.mjs` |
| Open heights | `core/heights-wild.mjs`, `core/plains-scene.mjs`, `tests/heights-wild.test.mjs`, `tests/plains-scene.test.mjs` |
| Movement | `core/engine.mjs`, `core/arcade-rules.mjs`, `core/cpu-mind.mjs`, `core/smart-spar.mjs`, `project.json`, `tests/jump-arcs.test.mjs` |
| Body | `core/body-motion.mjs`, `core/fx.mjs`, `core/grounding.mjs`, `tests/air-body.test.mjs` |
