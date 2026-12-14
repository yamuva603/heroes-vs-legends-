# Pulseforge

Pulseforge is a mobile armored rushdown fighter with a short jump-cancelable uppercut, a forward step-in punch and a separate reactor projectile. The retired legacy sprite version is no longer available in the live roster.

| Key | Stand | Crouch | Air |
| --- | --- | --- | --- |
| I | Reactor Jab | Body Jab | Air Jab |
| O | Piston Cross | Reactor Uppercut | Meteor Fist |
| J | Knee Check | Shin Kick | Air Knee |
| K | Arc Kick | Turbine Sweep (knockdown) | Jet Kick |
| P | Reactor Burst | Reactor Burst | — |
| L | Reactor Toss | Reactor Toss | Toward+L Forward Air Toss or Away+L Reverse Air Toss |

- **Toward+O** does Piston Rush. Cancel into **P** on hit.
- **Down+K in the air** does Reactor Stomp. **Shift in the air** does Air Boost once per jump.
- At close range, try **S+O → W → I → J → K**. Tap W as the uppercut hits, then use the three air attacks. Jet Kick ends in a knockdown.
- **L** or **Toward+L** throws forward on the ground. **Away+L** throws behind you. In the air, hold **toward or away** and press **L** to grab a nearby air opponent and throw in that direction. All four throws reuse Pulseforge’s grab pose.
- **L** escapes a grab on a fresh press. **A/D+L** rolls while knocked down.
- Choose **Team versus** for Guy/Pulseforge against Pulseforge/Guy. Player 1 presses **;** to tag and **F** for an assist. Player 2 uses **Numpad 7** and **Numpad 8**. Tag from neutral on the ground. A surviving teammate replaces a KO'd fighter. This release uses the engine's existing instant tag and assist entry.

## Sprite production and coverage

28 transparent 320×256 RGBA PNGs use a shared footline and pelvis anchor at (144, 236). The two source sheets were cropped at a uniform scale per sheet. The game mirrors the right-facing pose for left-facing combat. Punches, kicks and the projectile release use separate active poses. Reactor energy traveling across the stage is its own projectile.

Idle, walk, back-walk, low/air guard, recovery roll and Piston Rush reuse poses. These are marked provisional in Studio. Bespoke intermediate attack frames, a true rolling pose, and tag entrance and exit animations are still open. To cut the sheets again run `./cut-pulseforge.ps1 path-to-sheets` in PowerShell with `combat.png` and `reactions.png` in that folder. The crop manifest is under `assets/pulseforge-reactor/crops.csv`.

The source sheets were generated with built-in ImageGen. The combat prompt requested a 4×4 transparent sheet with consistent exposed face, short locs, silver/navy segmented armor, cyan reactor and blue sash, and separately posed movement, stance normals, aerial attacks and projectile release. The second prompt referenced the first sheet and requested a 4×3 transparent expansion for backward step, guard, recoil, fall, down, rise, grab, air knee, stomp and hammerfist.

## Combat lab

Select Pulseforge as Player 2 in **Training** and choose **Adaptive spar**. The dummy uses ordinary game inputs to close distance, block visible attacks, punish jumps, and follow confirmed hits. To rerun the combo search, run `node analyze-pulseforge.mjs pulseforge-analysis.json` from the engine folder. The JSON lists exact button ticks and failure counts.

**B — Pulse Beam.** A three-hit energy beam that costs 40 meter. On hit, press B after Piston Cross or Piston Rush.

## Pulse Blast and Reactor Charge

- **Pulse Blast — Toward, Down, Down-Toward + LP (623+LP), or Down-Toward + Special.** A reactor uppercut for anti-air (6/5/22). His upper body is invincible for the first 8 ticks but his feet stay hittable, so low attacks and sweeps still beat it. It hops slightly and knocks the target down. Body Jab and Shin Kick cancel into it on hit.
- **Reactor Charge — hold back for 36 ticks, then Toward + HP; or Toward + Special.** A shoulder rush (9/10/18, 100-tick cooldown) that drives about 140 px and knocks down. Piston Cross and Piston Rush cancel into it on hit (LP → HP → Toward+Special). An uncharged Toward+HP is still Piston Rush.
