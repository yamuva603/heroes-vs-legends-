# Vela Strike (velastrike) - ability sheet

Move sheet: `velastrike-moves.png` (green = anchor, red line = ground, red box = hit box on the contact frame, blue = hurt box).

- Render scale **2.25**, standing body height **59px** in the sprite (about 133 world px), art pipeline: atlas crops.
- Palette (idle): #f0f0f0 #101010 #303030 #301010 #707070 #d0d0d0
- Frames measured: 70; flagged items: 82.

| Move | Name | S/A/R | Poses (distinct) | Needs | Status |
|---|---|---|---|---|---|
| lp | Light punch | 4/3/9 | 3 (1) | anticipation, extended contact, ease-back | 1 more pose(s); starts and ends on idle pose; drawn reach 52px vs hit box edge 81px (-29) |
| hp | Heavy punch | 8/5/15 | 3 (1) | wind-up, contact, follow-through, recovery | 2 more pose(s); starts and ends on idle pose; drawn reach 52px vs hit box edge 93px (-41) |
| lk | Light kick | 4/3/9 | 3 (1) | anticipation, extended contact, ease-back | 1 more pose(s); starts and ends on idle pose; drawn reach 52px vs hit box edge 100px (-48) |
| hk | Heavy kick | 8/5/15 | 3 (1) | wind-up, contact, follow-through, recovery | 2 more pose(s); starts and ends on idle pose; drawn reach 38px vs hit box edge 118px (-80) |
| crouch-lp | Light punch | 4/3/9 | 3 (1) | crouch, extended contact, follow-through, recover | 1 more pose(s); starts and ends on idle pose |
| crouch-hp | Heavy punch | 8/5/15 | 3 (1) | crouch, coil, rising contact, recover | 1 more pose(s); starts and ends on idle pose; drawn reach 43px vs hit box edge 93px (-50) |
| crouch-lk | Light kick | 4/3/9 | 3 (1) | crouch, extended contact, follow-through, recover | 1 more pose(s); starts and ends on idle pose; drawn reach 56px vs hit box edge 100px (-44) |
| crouch-hk | Heavy kick | 8/5/15 | 3 (1) | crouch, wind-up, floor contact, follow-through, rise | 2 more pose(s); starts and ends on idle pose; drawn reach 52px vs hit box edge 118px (-66) |
| air-lp | Light punch | 4/3/9 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose; drawn reach 47px vs hit box edge 81px (-34) |
| air-hp | Heavy punch | 8/5/15 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose; drawn reach 47px vs hit box edge 93px (-46) |
| air-lk | Light kick | 4/3/9 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose; drawn reach 52px vs hit box edge 100px (-48) |
| air-hk | Heavy kick | 8/5/15 | 3 (1) | air stance, extended contact, return | starts and ends on idle pose; drawn reach 34px vs hit box edge 118px (-84) |
| throw | Violet Takedown | 3/2/23 | 3 (1) | reach, grab, release | starts and ends on idle pose |
| special | Violet Crescent | 10/1/22 | 3 (1) | draw-back, release, follow-through, settle | 1 more pose(s); starts and ends on idle pose |

**Other flags (review, many are intentional dynamic poses):**

- pop: `special` frame 2: body height jumps 32->54 between frames
