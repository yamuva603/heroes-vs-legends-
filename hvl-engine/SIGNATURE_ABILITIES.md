# HVL signature abilities

Use **B** for Player 1, **Numpad Decimal** for Player 2 or **View** on the default controller mapping. The input action is named `signature` for remapping. Enable **Infinite meter** in Training to try both moves immediately. The HUD shows readiness, cooldown, or meter still needed.

| Fighter | Signature | Meter | Startup / active / recovery | Cooldown |
| --- | --- | --- | --- | --- |
| Guy | Smoke Veil | 30 | 4 / 7 / 11 | 145 ticks |
| Pulseforge | Pulse Beam | 40 | 15 / 12 / 25 | 190 ticks |

**Smoke Veil** has no hitbox. Hold left or right when it starts to latch that direction. It moves Guy up to 56 world units, subject to the wall and fighter pushboxes. Neutral steps forward. Smoke fades Guy's silhouette briefly while his shadow and collision stay readable. A clean hit can interrupt it. Guy can also cancel Retreating Cut into Veil on hit.

**Pulse Beam** charges in place and then fires across a 320-unit region starting 73 units in front of Pulseforge. It hits at move ages 15, 20 and 25 with 46 base damage each, before normal combo scaling. It can be blocked and charging Pulseforge can be hit. Piston Cross and Piston Rush can cancel into it on hit. Pulse Beam itself gives Pulseforge no meter on contact.

## Configuration

A character's `signature` names a move. Add a `signature` button command that resolves to that move. The command's `posture`, priority and buffer govern activation. A regular move may use `cost`, `cooldown`, `brakeOnStart`, `meterGain` and `blockMeterGain`. The same properties are used for signature moves. The cost is paid once, on accepted activation. Cooldown uses simulation ticks, starts on activation, and survives tagging out.

- Use `windows` for disjoint, half-open hit ranges inside the normal active span. Each window can hit once. The `box` shapes both Pulse Beam's collision and its rendered beam.
- Use `noContact: true` to define a move without attack regions. Its `movement` can latch the direction on activation with `lockDirection` and shut off residual movement with `stopAtEnd`. Movement still observes arena edges and pushboxes.
- Use `effect: {kind, color, from, until}` for body-independent visuals. `beam` draws charge light and firing energy. `veil` also accepts `opacity` and draws smoke around the fading silhouette. Times are move ages and the interval excludes `until`.
- Use `cancelRules` with the destination move for signature routes. Existing hit, block, posture and meter conditions still apply. An empty rule list provides no outgoing cancel.

## Art and transitions

16 new transparent PNG cels use a 320×256 canvas and [144, 236] anchor. The new art supplies each fighter's activation, contact or step, recovery, alternate idle, two walk passing positions, jump rise, and landing. Both idle and walk cycles now use the additional cels. Jump and landing transitions use the new poses without adding movement locks. The attack-specific silhouettes, hitstop and punishable recovery remain separate from the particle effects.

The four source sheets were generated with built-in ImageGen from the project character references. Run `./cut-signature-cels.ps1 path-to-sheets` to recreate the individual PNGs using `signature-cels.csv`. The kit still uses some shared normal anticipation and recovery poses. Each signature has a dedicated three-phase sequence rather than frame-by-frame bespoke movement throughout every normal and cancel.
