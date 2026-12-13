# Pulseforge (pulseforge-reactor) - ability sheet

Move sheet: `pulseforge-reactor-moves.png` (green = anchor, red line = ground, red box = hit box on the contact frame, blue = hurt box).

- Render scale **1**, standing body height **150px** in the sprite (about 150 world px), art pipeline: one PNG per pose.
- Palette (idle): #101010 #303030 #505050 #303050 #101030 #707070
- Frames measured: 93; flagged items: 2.

| Move | Name | S/A/R | Poses (distinct) | Needs | Status |
|---|---|---|---|---|---|
| lp | Reactor Jab | 4/4/10 | 3 (3) | anticipation, extended contact, ease-back | 1 more pose(s) |
| hp | Piston Cross | 8/4/10 | 3 (3) | wind-up, contact, follow-through, recovery | 2 more pose(s) |
| lk | Knee Check | 5/4/10 | 3 (3) | anticipation, extended contact, ease-back | 1 more pose(s) |
| hk | Arc Kick | 8/4/10 | 3 (3) | wind-up, contact, follow-through, recovery | 2 more pose(s) |
| crouch-lp | Body Jab | 4/4/10 | 3 (3) | crouch, extended contact, follow-through, recover | 1 more pose(s) |
| crouch-hp | Reactor Uppercut | 6/4/10 | 3 (3) | crouch, coil, rising contact, recover | 1 more pose(s) |
| crouch-lk | Shin Kick | 5/4/10 | 4 (4) | crouch, extended contact, follow-through, recover | OK |
| crouch-hk | Turbine Sweep | 8/4/12 | 5 (4) | crouch, wind-up, floor contact, follow-through, rise | OK |
| air-lp | Air Jab | 4/4/10 | 3 (2) | air stance, extended contact, return | OK |
| air-hp | Meteor Fist | 7/4/10 | 3 (2) | air stance, extended contact, return | OK |
| air-lk | Air Knee | 4/4/10 | 3 (2) | air stance, extended contact, return | OK |
| air-hk | Jet Kick | 6/4/10 | 3 (2) | air stance, extended contact, return | OK |
| throw | Reactor Toss | 5/3/15 | 3 (3) | reach, grab, release | OK |
| special | Reactor Burst | 11/1/17 | 3 (3) | draw-back, release, follow-through, settle | 1 more pose(s) |
| piston-rush | Piston Rush | 7/4/10 | 3 (3) | wind-up, contact, recovery | OK |
| reactor-stomp | Reactor Stomp | 5/7/11 | 3 (2) | wind-up, contact, recovery | OK |
| reverse-throw | Reverse Reactor Toss | 5/3/15 | 3 (3) | wind-up, contact, recovery | OK |
| air-throw | Forward Air Toss | 5/3/15 | 3 (2) | air stance, extended contact, return | OK |
| reverse-air-throw | Reverse Air Toss | 5/3/15 | 3 (2) | wind-up, contact, recovery | OK |
| pulse-beam | Pulse Beam | 15/12/25 | 4 (4) | wind-up, contact, recovery | drawn reach 83px vs hit box edge 393px (-310) |

**Other flags (review, many are intentional dynamic poses):**

- anchor: `crouch-hk` frame 2: body center +20px from anchor
