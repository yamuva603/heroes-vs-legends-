# Ronin-7 art request

Ronin-7 (`synth-dual-saber`) is playable. His idle is the hand-drawn stance in
[`source/`](source/); every other frame is a cut-out stand-in posed from that one
drawing by [`cutout.html`](cutout.html) (arms, sabers and lead leg rotated at
their joints). This sheet lists the full drawings needed to replace them. To
change a stand-in pose, edit [`cutout-poses.mjs`](cutout-poses.mjs) and run
`cutout.html?upload=<receiver>`. Character design: [`../SYNTH_DUAL_SABER.md`](../SYNTH_DUAL_SABER.md).
Pose guide: [`pose-reference.png`](pose-reference.png) (green cross = ground anchor).

## Drop-in rules

Every file replaces the placeholder of the same name in
`assets/synth-dual-saber/`. Nothing else has to change: moves, inputs,
combos and the CPU already point at these names.

- Transparent PNG, **440 × 340** canvas, no background, border, label or effects.
- Ground anchor at pixel **(220, 280)**: on grounded frames the feet rest on
  y = 280 and the body is centred near x = 220. Airborne frames keep the hip at
  roughly the standing height; the engine moves the whole frame.
- Facing right. Same scale in every frame (standing height about 165 px to the
  top of the helmet, slightly taller than Vera Strike).
- Pixel art matching the other fighters: 1 art pixel = 1 image pixel, hard
  edges, dark outline, limited shading bands. No anti-aliased painting.
- Sabers: same blade length (about 62 px) and red in every frame; no motion
  trails baked in (the engine draws swing trails and the Crimson Wave).
- No opponent in throws, no projectile in body frames.
- Style: low, wide two-sword stance; front blade raised, rear blade low;
  reverse grip (blade along the forearm) where noted; bent elbows on slashes.

## Image-tool prompt (prefix for every frame)

> 2D arcade fighting-game pixel art sprite, side view facing right, transparent
> background, original Black male synthetic swordsman, athletic muscular build,
> short black buzz cut, dented segmented grey metal helmet with a narrow visor
> slit covering most of the face, bare chest, heavy torn black cloak with dark
> red lining over the left shoulder, worn leather straps and belt, dark baggy
> trousers, rugged boots, a red energy saber in each hand, same scale and ground
> line as a standing reference frame, crisp 1-pixel outlines, no motion blur.

Then add the pose line from the table below.

## Frames

| File | Used by | Pose |
| --- | --- | --- |
| ready.png, ready-b.png | idle, rise, settle | **Done: hand-drawn art from `source/ronin-7-stance-pixel-v1.webp`.** Approved stance (see `stance-v2` reference): low wide bent-knee stance, rear saber raised high over the helmet, lead saber angled down and forward beside the lead leg; b = breathing variant |
| walk-a … walk-d.png | walk, back-walk | Four-step walk cycle in the low stance, blades held as in ready |
| dash.png | dash | Forward run, body leaning hard, both blades reversed along the forearms trailing back, cloak flaring |
| backdash.png | backdash | Small hop backward, guard stance |
| crouch.png | crouch, crouch attacks | Deep crouch, rear knee near the floor, front blade up, rear blade angled back |
| land.png | land | Landing crouch |
| jump.png, jump-fall.png | jump | Tucked jump; legs extending on the way down |
| guard.png | block | Standing guard, blades crossed in an X in front of the face |
| guard-low.png | block-low | Crouching guard, blades crossed low |
| guard-air.png | block-air | Airborne guard, blades crossed |
| hit.png | hit | Rocked backward, head snapped back |
| low-hit.png | reaction-low-hit | Doubled over forward |
| air-hit.png | reaction-launch | Launched, body arched backward, limbs flung |
| fall.png | reaction-fall | Falling horizontally on his back; **blades switched off**, hilts still in his fists |
| down.png | knockdown | Lying flat on the ground; **blades switched off** |
| rise.png | rise | Kneeling, getting up |
| roll.png | recovery-roll | Tucked roll |
| jab-load.png, jab.png | LP Saber Jab | Front blade pulled back, then a quick forward slash at shoulder height |
| cross-load.png, cross.png | HP Crossing Fang | Both blades coiled back over the shoulder, then an X slash forward |
| knee-chamber.png, snap-kick.png | LK Snap Kick | Knee raised, then a straight front kick at waist height |
| round-load.png, round-kick.png | HK Hook Heel | Chamber, then a high roundhouse kick with blades out for balance |
| crouch-poke.png | Down+LP | Low forward saber poke from the crouch |
| crouch-kick.png | Down+LK | Low shin kick from the crouch |
| rise-load.png, rising-fang.png | Down+HP Rising Fang (launcher) | Crouched with blades low behind, then rising with both blades slashing straight up |
| sweep-load.png, sweep.png | Down+HK Ground Reaper | Spinning low wind-up, then front leg sweeping along the floor with the front blade skimming the ground and the rear blade raised |
| air-poke.png | Air LP | Airborne forward-down saber poke |
| air-cross-load.png, air-cross.png | Air HP Falling Cross | Blades raised overhead, then both slashing down-forward |
| air-knee.png | Air LK | Airborne knee strike |
| air-kick.png | Air HK | Airborne forward kick |
| grab-load.png, grab.png, toss.png | throws | Reaching hand (blade reversed along the forearm), grab, then a throwing heave |
| air-grab.png | air throws | Airborne grab |
| wave-load.png, wave-fire.png, wave-settle.png | P Crimson Wave | Blades drawn back low, then a wide horizontal double slash, then settle |
| saber-throw-load.png, saber-throw-release.png, saber-throw-recover.png | Back+P Saber Throw | Front saber cocked behind the head, then released (front hand **empty**), then recovering with an empty front hand |
| thrust-load.png, thrust.png | Forward+P Twin Saber Thrust | Blades pulled to the hips pointing forward, then a full lunge with both blades driven straight ahead |
| rush-load.png, rush.png | B Twin Fang Rush | Blades wound back, then a dashing X slash |
| drop-load.png, drop-strike.png | Air Down+HK Fang Drop | Blades raised overhead in the air, then diving down-forward with both blades pointing down |

## After the art lands

1. Copy the PNGs into `assets/synth-dual-saber/` (same names).
2. Open Practice mode with "Show collision boxes" on and check each attack's
   red hitbox still covers the blade or foot; adjust the move's `box` in
   `project.json` if the new art reaches further or shorter.
3. Set his `animationRequirements` entries back to `"placeholder": false`.
4. Run the browser test runner (`tests/web/index.html`).
