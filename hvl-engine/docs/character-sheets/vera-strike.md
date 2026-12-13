# Vera Strike (vera-strike) - ability sheet

Move sheet: `vera-strike-moves.png` (green = anchor, red line = ground, red box = hit box on the contact frame, blue = hurt box).

- Render scale **1**, standing body height **142px** in the sprite (about 142 world px), art pipeline: one PNG per pose.
- Palette (idle): #101010 #303030 #f0f0d0 #f0d0d0 #301030 #b09090
- Frames measured: 80; flagged items: 5.

| Move | Name | S/A/R | Poses (distinct) | Needs | Status |
|---|---|---|---|---|---|
| lp | Needle Jab | 3/4/8 | 3 (2) | anticipation, extended contact, ease-back | 1 more pose(s) |
| hp | Spinning Backfist | 6/4/8 | 3 (2) | wind-up, contact, follow-through, recovery | 2 more pose(s); drawn reach 59px vs hit box edge 101px (-42) |
| lk | Quick Knee | 4/4/8 | 3 (2) | anticipation, extended contact, ease-back | 1 more pose(s) |
| hk | Whip Kick | 7/4/8 | 3 (2) | wind-up, contact, follow-through, recovery | 2 more pose(s) |
| crouch-lp | Low Feint Jab | 3/4/8 | 3 (2) | crouch, extended contact, follow-through, recover | 1 more pose(s) |
| crouch-lk | Ankle Tap | 4/4/8 | 3 (2) | crouch, extended contact, follow-through, recover | 1 more pose(s) |
| crouch-hp | Spring Uppercut | 5/4/8 | 3 (2) | crouch, coil, rising contact, recover | 1 more pose(s) |
| crouch-hk | Low Spin Sweep | 8/4/12 | 3 (2) | crouch, wind-up, floor contact, follow-through, rise | 2 more pose(s) |
| air-lp | Flip Jab | 4/4/8 | 3 (2) | air stance, extended contact, return | OK |
| air-hp | Flying Backfist | 6/4/8 | 3 (2) | air stance, extended contact, return | OK |
| air-lk | Rising Air Knee | 4/4/8 | 3 (2) | air stance, extended contact, return | OK |
| air-hk | Violet Heel Drop | 6/4/8 | 3 (2) | air stance, extended contact, return | OK |
| throw | Tumbling Throw | 5/3/15 | 3 (2) | reach, grab, release | OK |
| reverse-throw | Reverse Tumbling Throw | 5/3/15 | 3 (2) | wind-up, contact, recovery | OK |
| air-throw | Air Tumbling Throw | 5/3/15 | 3 (2) | air stance, extended contact, return | OK |
| reverse-air-throw | Reverse Air Tumbling Throw | 5/3/15 | 3 (2) | wind-up, contact, recovery | OK |
| special | Violet Spark | 10/1/16 | 4 (4) | draw-back, release, follow-through, settle | OK |
| violet-rush | Violet Rush | 6/7/13 | 3 (2) | wind-up, contact, recovery | OK |
| violet-dive | Violet Dive | 5/7/11 | 3 (3) | wind-up, contact, recovery | OK |

**Other flags (review, many are intentional dynamic poses):**

- scale: `walk` frame 0: standing body height 122 vs median 142 (-14%)
- scale: `back-walk` frame 1: standing body height 122 vs median 142 (-14%)
- pop: `violet-rush` frame 1: body height jumps 142->109 between frames
- pop: `violet-rush` frame 2: body height jumps 109->142 between frames
