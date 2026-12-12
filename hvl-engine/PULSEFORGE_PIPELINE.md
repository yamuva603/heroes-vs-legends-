# Pulseforge production reference

The modern character ID is `pulseforge-reactor`. The retired `pulseforge` build is filtered from the live game and offline package. The current Pulseforge ships with 39 individual pose PNGs and 20 moves. Start the next fighter in a separate ID and asset folder, and use shared engine functions for collision, input, reactions, signature costs and tags.

| Pass | Required output |
| --- | --- |
| Identity | One written visual reference, fixed silhouette and palette, right-facing source poses |
| Art | Idle variation, walk passing poses, dash and backdash, crouch, rising jump, tucked jump and landing |
| Normals | LP, LK, HP and HK in standing, crouching and air. Show anticipation, contact and recovery. |
| Universal defense | Standing, low and air guard. Hit, low hit, launch, air recoil, fall, knockdown and get-up. Ground and air throws, escape and recovery roll. |
| Character identity | Unique approaches, one signature, and a distinct playstyle. Keep all hit effects and projectiles separate from the body art. |
| Team | At least one usable assist, tag rotation, KO replacement and retained resource state |
| Lab | Five verified routes, keyboard and logical input notation, both facings, guard and whiff behavior, corner checks and CPU scouting |
| Delivery | Cut frames, source sheets, crop manifests, Studio-importable character package, offline game, and list of provisional cels |

## Pulseforge example

Pulseforge uses a fixed 320×256 transparent canvas with foot/pelvis anchor [144,236]. The renderer mirrors the same right-facing assets. Start with one scale per source sheet and match standing height to the existing fighter scale. Inspect feet, anatomy, margins and weapon or limb clearance after cutting. Read pose contacts before fitting hitboxes. Retain sources and crop metadata so images can be regenerated.

The first 28 frames came from combat and reaction sheets. Three more covered shin recoil and low attack transitions. The final eight added Beam, another idle, walk passing positions, jump rise and landing. Define the fighter in project.json, connect animation clips, then author movement, contact rectangles, stuns, cancel rules and meter behavior. Pulseforge demonstrates a rushdown assist, directional ground/air throws, a jump-cancel launcher, duckable Burst and a three-window Beam signature.

Use `cut-pulseforge.ps1` with combat.png, reactions.png and low-pass.png for the first 31 cels. The general signature cutter and `signature-cels.csv` cover the later beam and movement sheets. Generate a Studio JSON with `node pack-character.mjs pulseforge-reactor output.json`. The stock build already contains that ID. Import the package into a project without it, or replace the fighter through the project configuration editor.

## Readiness

Ready as a gameplay template. The current provisional clips are idle, walk, back-walk, low guard, air guard, recovery roll, Piston Rush, reverse throw and both air throws. The standing grab cel is reused for directional throws. Incoming launch and air-hit share recoil artwork. Team swaps use the current instant tag and assist entries. Dedicated throw variants, roll, air guard, tag entrance/exit, and bespoke links between normals are remaining animation work. These are visual production gaps rather than dependencies for adding a different fighter.
