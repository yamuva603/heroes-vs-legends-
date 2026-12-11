# Signature training polish

The supplied Pulseforge versus Guy session contains 3,094 ticks. Both Beam casts connected on all three windows. The log shows 12 Arc Kick misses, with Arc Kick starting at a fighter-center gap of 320 to 518 units in that recording. Basic normals missed at similar distances. Reactor Burst landed repeatedly at projectile distance. There were no reported missing sprites or runtime errors. Several Beam inputs arrived while the move was still on cooldown. One input landed inside the normal input buffer and fired when the cooldown expired.

- The arena now shows numeric meter and signature readiness beneath each fighter's health. Startup, active and recovery states are labeled. These readouts are recorded in the gameplay video because they are drawn into the arena canvas.
- Training has Close, Mid-range, and Projectile range spacing presets. Select a preset before recording. Changing it starts a fresh match.
- Optional missed-attack feedback measures a melee move's active hitboxes against the target hurtboxes during the attempt. For a horizontal whiff, the number is the closest missed edge-to-edge gap, in world units. It can also report an incompatible height or a protected target. Projectiles remain outside the melee feedback.
- Pulse Beam now uses a softer edge glow with the same collision and timing.

The tested session replayed through its final tick. Damage, meter costs, cooldowns and existing combo timing are unchanged.
