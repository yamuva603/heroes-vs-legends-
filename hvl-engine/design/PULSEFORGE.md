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
