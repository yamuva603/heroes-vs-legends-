# Character art spec

The standard every fighter's art must meet so moves look clean in play. Guy is the reference build. Check new art with `python3 audit-characters.py` and review `make-character-sheets.py` output before wiring it in.

## Canvas, anchor and scale

- One PNG per pose, **320 x 256**, transparent background. (Astrid ships on 304 x 256 with anchor x=120 because her spear reaches far forward; widen the canvas, move the anchor, and keep it identical for every frame of the character.)
- Anchor **(144, 236)**: the lowest foot pixel sits on row **236**, and the body's center of mass is at x = 144. Weapons and limbs extend freely, but never touch the canvas edge (cropped art is the commonest cause of a cut-off spear).
- **One scale per character.** Author every pose at the same size. Never fit a pose to its frame, which is what made Astrid's body range from 0.68x to 1.35x.
- Author at the size it is drawn, or a whole-number multiple, to avoid shimmer. Standing height targets (world px) are in the table below; match a new character to Guy unless the design says otherwise.

## Model sheet (before any move art)

Front, side and three-quarter views; proportions in head heights; the full armor piece list; weapon length in pixels and relative to height; a palette of at most 12 colors plus one outline color. Every pose must use the same pieces. Do not remove or change armor between sheets (the ground and air sheets of Astrid differ, which is why her outfit changes when she jumps).

## Poses per move

| Move type | Minimum key poses | Notes |
|---|---|---|
| Light normal | 4 | anticipation, extended contact, ease-back; contact differs clearly from idle |
| Heavy normal | 5 | wind-up, contact, follow-through, recovery |
| Launcher | 4 | crouch, coil, rising contact, recover |
| Sweep | 5 | crouch, wind-up, floor-level contact, follow-through, rise |
| Projectile special | 4 | draw-back, release on the contact frame, follow-through, settle |
| Throw | 3 | reach, grab, release |
| Air normal | 3 | air stance, extended contact, return |

Startup and recovery must not be the idle pose. No pose lasts a single tick. The contact pose lasts the move's active frames.

## Weapons and armor

- Weapon length, shape and colors never change between poses. It moves along a clear line, and the swing trail arc (`swingTrail`) follows its path.
- The hit box's front edge sits about 6-8 px inside the drawn weapon tip, so a hit always shows contact.
- Armor is big readable shapes with few colors and a consistent outline. Fine filigree and small plates shimmer when sprites move.
- Projectiles are drawn bright because the engine renders them additively; dark outlines disappear.

## Measured today

| Fighter | Scale | Standing height (world px) | Weapon and notes |
|---|---|---|---|
| Pulseforge (Legacy) | 2.25 | 135 |  |
| Vela Strike | 2.25 | 133 |  |
| Guy | 1 | 156 | sword/crossbow |
| Pulseforge | 1 | 150 |  |
| Vera Strike | 1 | 142 |  |
| Astrid | 0.84 | 177 | spear about 190 px long |

## QA checklist

1. Audit shows no baseline, anchor or cropped flags.
2. Scale flags and pops reviewed (dynamic poses are fine, accidental size changes are not).
3. Every move meets its key pose count and does not start and end on idle.
4. Weapon tip and hit box edge agree.
5. Frame timing equals the move's startup + active + recovery.
6. View the move sheet and play the move; check at normal speed, not only as a still.
