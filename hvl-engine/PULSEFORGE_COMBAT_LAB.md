# Pulseforge combat lab

## What the supplied files show

The session contains 2,145 simulation ticks, about 35.8 seconds at 60 Hz. Pulseforge fought an idle Guy with infinite dummy health. The recording peaked at a three-hit combo. It logged 12 misses and 267 cancel evaluations, including repeated checks of the same buffered input. The capture reported no missing sprites or runtime errors. Video frames show the fighters overlapping during close attacks and crossing during jumps. Pulseforge's idle was also alternating between his neutral and raised guard art.

Pulseforge now keeps his neutral pose in idle, and his tucked jump uses a shorter hurtbox fitted to that pose. Piston Cross now cancels into Arc Kick on hit. The new cancel stays closed on block and whiff.

## Verified routes

The search uses actual engine input, hitstun, collisions, hitstop and combo scaling. Distances are initial fighter-center separations in world units. The figures are for an idle Guy in mid-screen training.

| Start distance | Inputs | Hits | Damage |
| --- | --- | --- | --- |
| 65 | I → O → K → P | 4 | 257 |
| 85 | I → S+O → W → air I → air O → air K | 5 | 253 |
| 110 | I → S+J → O → P | 4 | 227 |
| 145 | K → P | 2 | 173 |

At 65, removing the new Arc Kick cancel falls back to I → O → P for 204 damage. At 85, the five-hit aerial route already existed. **W** is the launcher follow-up, and the first air button is pressed after leaving the ground. The JSON records exact inputs and trial timings. The search tries several delays and retains a limited number of routes per step, so a missing route is evidence to investigate rather than proof of impossibility.

## Recommended combat work

1. **Teach the launch route in practice mode.** Give the player a jump cue as the uppercut connects and mark the first airborne attack window. The recording landed three uppercuts and never reached the five-hit route. MVC2 makes the launch and pursuit sequence a core part of its air chains. [MVC2 move and chain guide](https://gamefaqs.gamespot.com/ps2/561477-marvelvscapcom2/faqs/7603)
2. **Prototype an aerial reactor finisher.** Pulseforge's current Reactor Burst is grounded. An air-only, meter-spending palm burst could catch opponents pushed outside Jet Kick's reach. Start by authorizing it from Meteor Fist on hit, then test the damage and spacing cost against the ordinary Jet Kick knockdown.
3. **Test tag extensions separately.** The recording was 1v1 against an idle dummy. Compare Guy's assist at several ranges before giving Pulseforge extra recovery or extending hitstun. Keep any new tag route dependent on timing and reserve availability.
4. **Finish the stance art.** Add two subtle idle cels, a distinct attack anticipation pose and more walk and landing frames on the shared footline. Keep the guard silhouette distinct so the opponent can read it.

**Adaptive spar** is a deterministic practice opponent with spacing, delayed reactions and hit-confirmed chains. The separate search runs trial matches and compares route outcomes. It currently studies Pulseforge against Guy at fixed starting distances, with idle and guard drills. It does not establish matchup balance or learn from live players.

