# Signature playtest and balance

Ran the existing deterministic CPU policy at close, mid and long spacing with both assignments, at each corner, and in two seeded signature drills. This gives 10 reproducible scenarios. Open the JSON for move frequency, hits, blocks, meter spent and gained, route lengths and remaining life.

- Guy's longest recorded CPU routes were five hits. Pulseforge reached six in several trials. These samples showed no repeating launcher or signature loop beyond those lengths. The human-executable four-hit Guy ground chain and prior air routes passed regression tests.
- Pulseforge spent 40 meter on a confirmed beam in the close and mid-range tests and landed all three windows. In the seeded long-range drill Guy blocked all three windows. A separate test confirmed a close jab interrupts the charge and that holding guard blocks the beam without health damage.
- In the seeded disengage drill Guy paid 30 meter for Veil. The move dealt no damage. Focused tests verified 56 units of directional movement in open space, cooldown enforcement and vulnerability to a close hit.
- Neither bot used a signature in the unseeded long-range fights or the corner trials. Those samples reveal CPU decision coverage gaps. The signature tests cover mechanics independently of that policy. Wins changed with slot and spacing, so these trials do not establish tournament balance.
- Meter is paid once per activation. Pulse Beam earns no attacker meter on hit or block, and a team tag preserves each reserve's remaining cooldown.

## Remaining work

Normal attacks still have uneven intermediate animation coverage, especially cancels that jump directly between poses. The jumps have a new extension and landing, while the descent still reuses the tucked airborne pose during free movement. Verify posture and retaliate windows with more human matches, particularly Beam vs a jump-in near the corner and Veil after a blocked poke. The current CPU uses Veil sparingly. Existing normal recovery, throw escapes, knockdowns, and lockdown remain live during these tests.

Reproduce the data with `node scout-bot-match.mjs output.json`.
