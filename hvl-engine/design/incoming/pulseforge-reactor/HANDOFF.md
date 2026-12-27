# Pulseforge attack art

107 transparent body cels cover 33 attacks and the Fusion Drive variant. Each uses the established 320 × 256 canvas, [144, 236] ground anchor and right-facing orientation. This delivery covers moves only. Movement, guard, reactions and the entrance stay unchanged.

## Integration

- Preserve the stock geometry after resolving Fast tuning, medium normals and strike alignment. Strike alignment checks source filenames, so capture those boxes before swapping images. Keep the existing per-frame collision data. Do not apply Fast tuning twice to the six medium attacks.
- Use the intake phase names. Piston Cycle and Fusion Drive each have three contact drawings on the original three windows. Core Ignition has two. Use the Fusion Drive set only when the finisher is active. The offline game uses Piston Cycle for both until that switch is wired.
- Pulse Blast uses a crouched wind-up and rising fist to follow the live vertical launch and tall strike box. Pulse Beam uses both hands pointing forward. Reactor Stomp drives the boot down.
- Reactor Burst uses effects/reactor-burst.png with anchor [26,16]. Keep existing speed, muzzle offset and box. The review beam is a separate layer. Keep the game's beam in the fight to avoid drawing two.
- Optional active layers use pulse-arc [0,224] on Pulse Blast, flux-guard [-20,157] on Flux Guard and fusion-ring [-60,153] on Fusion Drive.

No changes requested to timing, hit frames, reach or physics. The playable art preview was assembled separately from the shared project.
