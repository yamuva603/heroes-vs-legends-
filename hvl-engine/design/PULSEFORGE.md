# Pulseforge — art requests

Pulseforge (`pulseforge-reactor`): dark hair, silver/navy armor, cyan reactor
energy, blue sash. Cels live in `assets/pulseforge-reactor/` (320×256 canvas,
anchor 144,236). Energy effects stay separate from body cels.

## Ability pass art requests (2026-12)
Pulse Blast and Reactor Charge ship with reused approved cels; these poses
still need dedicated hand-drawn art:
- **Reactor Charge**: a lowered shoulder-charge pose with the reactor arm
  tucked, plus a braking/impact cel. It currently uses `beam-load` → `dash`
  (held through the active frames) → `cross`.
- **Pulse Blast**: a crouched reactor wind-up with the fist glowing, and an
  airborne uppercut release (body off the ground). It currently uses
  `crouch` → `beam-load` → `uppercut` → `jump-rise`; the cyan arc is a swing
  trail, not baked art.
- **Normals**: a pulled-back cross-punch wind-up (Piston Cross borrows
  `beam-load`) and a high kick chamber (Arc Kick borrows `knee`).

## Full redraw from pose references (2026-12-15)
Redraw every state over the pose guides in
[`design/poses/pulseforge-reactor/`](poses/pulseforge-reactor/), 218 drawings
for 40 states. Overview sheets: `pulseforge-reactor-normals.png` (12 normals,
96), `pulseforge-reactor-specials.png` (specials and throws, 79) and
`pulseforge-reactor-movement.png` (movement, guard and reactions, 43). Live
page: [`design/poses/poses.html?fighter=pulseforge-reactor&show=all`](poses/poses.html).
The normals come first if the set is split.
- **Pulse Blast** follows the Studio's two-handed `blast` clip, not the
  crouched wind-up and rising uppercut described above: check which one the
  move should be before drawing it.
- One drawing per guide, same file name (`lp-startup.png`, `lp-contact.png`,
  `lp-recovery-2.png`, …), delivered to `design/incoming/pulseforge-reactor/`.
- Follow the guide's pose, limb positions and foot placement; draw Pulseforge
  himself (dreads, dark skin, silver shoulder and forearm armour, navy pants,
  blue sash, silver greaves, cyan reactor core) in his current arcade
  pixel-art style, on his 320 × 256 canvas with feet on row 236 and his
  156 px standing height. The grey mannequin is a reference only: never trace
  or paste it into a frame.
- Facing right, transparent background, no effects in the body cels
  (sprite standard). Air attacks may sit above row 236.
- Check the set with `design/intake.html` before handing it over.
