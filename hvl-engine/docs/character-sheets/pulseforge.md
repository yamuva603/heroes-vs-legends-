# Pulseforge (Legacy) (pulseforge) - ability sheet

Move sheet: `pulseforge-moves.png` (green = anchor, red line = ground, red box = hit box on the contact frame, blue = hurt box).

- Render scale **2.25**, standing body height **60px** in the sprite (about 135 world px), art pipeline: atlas crops.
- Palette (idle): #101010 #f0f0f0 #101030 #d0d0d0 #303030 #103050
- Frames measured: 71; flagged items: 84.

| Move | Name | S/A/R | Poses (distinct) | Needs | Status |
|---|---|---|---|---|---|
| lp | Light punch | 5/3/9 | 3 (1) | anticipation, extended contact, ease-back | 1 more pose(s); starts and ends on idle pose; drawn reach 52px vs hit box edge 81px (-29) |
| hp | Heavy punch | 9/5/15 | 3 (1) | wind-up, contact, follow-through, recovery | 2 more pose(s); starts and ends on idle pose; drawn reach 56px vs hit box edge 93px (-37) |
| lk | Light kick | 5/3/9 | 3 (1) | anticipation, extended contact, ease-back | 1 more pose(s); starts and ends on idle pose; drawn reach 47px vs hit box edge 100px (-53) |
| hk | Heavy kick | 9/5/15 | 3 (1) | wind-up, contact, follow-through, recovery | 2 more pose(s); starts and ends on idle pose; drawn reach 47px vs hit box edge 118px (-71) |
| crouch-lp | Light punch | 5/3/9 | 3 (1) | crouch, extended contact, follow-through, recover | 1 more pose(s); starts and ends on idle pose |
| crouch-hp | Heavy punch | 9/5/15 | 3 (1) | crouch, coil, rising contact, recover | 1 more pose(s); starts and ends on idle pose; drawn reach 52px vs hit box edge 93px (-41) |
| crouch-lk | Light kick | 5/3/9 | 3 (1) | crouch, extended contact, follow-through, recover | 1 more pose(s); starts and ends on idle pose; drawn reach 65px vs hit box edge 100px (-35) |
| crouch-hk | Heavy kick | 9/5/15 | 3 (1) | crouch, wind-up, floor contact, follow-through, rise | 2 more pose(s); starts and ends on idle pose; drawn reach 58px vs hit box edge 118px (-60) |
| air-lp | Light punch | 5/3/9 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose |
| air-hp | Heavy punch | 9/5/15 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose; drawn reach 56px vs hit box edge 93px (-37) |
| air-lk | Light kick | 5/3/9 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose; drawn reach 47px vs hit box edge 100px (-53) |
| air-hk | Heavy kick | 9/5/15 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose; drawn reach 40px vs hit box edge 118px (-78) |
| throw | Reactor Toss | 3/2/23 | 3 (1) | reach, grab, release | starts and ends on idle pose |
| special | Pulse Blast | 14/1/22 | 3 (1) | draw-back, release, follow-through, settle | 1 more pose(s); starts and ends on idle pose |

**Other flags (review, many are intentional dynamic poses):**

- scale: `block` frame 0: standing body height 49 vs median 60 (-18%)
- scale: `block` frame 1: standing body height 51 vs median 60 (-15%)
- pop: `hit` frame 1: body height jumps 21->43 between frames
