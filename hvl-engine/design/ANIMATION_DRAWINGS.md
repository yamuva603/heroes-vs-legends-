# More drawings for every move

For the character artist. The camera, jumps and maps now move like an arcade fighter. What still looks stiff is the number of drawings: the game shows one pose, then another, with nothing between. Code can lean and stretch a drawing, but it cannot add a pose. Air drawings are in [AIR_POSES.md](AIR_POSES.md). File rules are in [SPRITE_STANDARD.md](../docs/SPRITE_STANDARD.md).

## Where we are and where to get to

Different drawings in each move today, over the whole roster:

| Move | Now | Aim | The drawings to add |
|---|---|---|---|
| Hit, high and low | 1-2 | 4 | snap back, furthest point with the head thrown, sag, recover |
| Knockdown | 1-2 | 4 | leave the ground, flat in the air, first contact, settle |
| Standing | 2-3 | 6 | a full breath: chest up, weight to the back foot, down, weight forward; cloth and hair one drawing late |
| Walk forward | 2-5 | 8 | contact, down, passing and up, for each leg |
| Walk back | 2-5 | 6 | its own guarded step, not the forward walk |
| Light punch and kick | 3-4 | 4 | a short load, a smear, the blow, the return |
| Heavy punch and kick | 3-8 | 7 | deep load, drive, smear, the blow, follow through past the target, settle, return |
| Dash | 1-3 | 4 | drop, push, full stretch, brake |
| Guard, high and low | 1 | 2 | the guard, and the guard pushed in by a blow |
| Crouch | 1-3 | 3 | going down, down, breathing |
| Throw | 2-8 | 6 | reach, grip, lift, turn, release, settle |

## Order

1. One fighter, finished completely, before any other. Guy is the best first: no cape or armour, and everyone plays him.
2. Within a fighter: hits and knockdown, then heavy attacks, then standing and walking, then the rest.
3. Then vera-strike and arcane-katana-mage, who have the fewest drawings.

## What makes a drawing count

- The outline changes. If two drawings filled in black look the same, one of them is wasted.
- Push the pose past what is realistic: the whole spine bends, the hips lead, the head is late.
- A smear is one drawing on the fastest tick: limb or blade stretched along its path.
- The blow itself is the widest, clearest drawing in the move.
- Keep the feet on the same spot unless the step is the point.

## Limits

- Move timing, reach and hit boxes stay as they are. New drawings share the same total ticks.
- Put the blow on the move's first active tick (`startup` in `project.json`).
