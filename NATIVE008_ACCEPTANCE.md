# Native 008: two-fighter vertical slice
Priority: finish a polished 1v1 match before expanding tools, tag, online or Roblox. Native 007 is baseline. Latest 008 sheets are primary art; preserve source and old designs separately. Import handoff ZIP locally; binary files are not yet on GitHub.

## Moves
Four standing, four crouching, four aerial normals, one throw and two specials per fighter. Pulseforge: jab, hook, low kick, side kick; low jab, rising punch, low boot, sweep; air jab, downward strike, knee, flying kick; Reactor Toss, Pulse Blast, Reactor Charge. Vela: jab, backhand, snap kick, roundhouse; palm, rising strike, ankle kick, sliding sweep; air palm, air backhand, flying knee, flying side kick; acrobatic throw, Violet Crescent, Phantom Spin. Names are proposed; map to actual CMD/CNS/AIR states, do not assume IDs. Keep existing working inputs. Document actual controls.

## Acceptance gates
1. Both selectable, complete match including KO and rematch. No crashes or missing sprite references.
2. No old body art or portraits; consistent pixel scale, ground anchors, palette and nearest-neighbor rendering. No neighboring fragments or checkerboard backgrounds.
3. Punches and kicks visibly distinct; no generic punch substitution for kicks. Separate opponent and effect rendering. Missing dedicated poses explicitly reported.
4. Test each move facing both directions, hit and guard, whiff recovery, throw release, jump/land, crouch, knockdown/recovery. Verify no stuck states. Preserve functional mechanics and adjust collision boxes only where verified necessary.
5. Distinct playstyles: Pulseforge heavier/slower, Vela quicker/more mobile. Tune only after visual integration. Preserve working special commands; document changes.
6. Match HUD, portraits, hit/guard sounds, readable effects, stage and round flow. No unnecessary feature expansion.
7. Deliver Windows build, actual controls/move list, contact sheets, action-to-frame mapping, validation logs, missing art list and git commit. Report actual Windows tests separately from static checks. Do not claim complete if gates fail.

## Execution order
Inspect baseline and inventory assets; extract/clean new art; map moves; integrate SFF/AIR; fix grabs and effects; test; polish; package. Upgrade Sprite Factory only as needed to unblock this milestone. Parallelize independent tasks if available. Keep Native 007 intact. Do not spend the sweep redesigning the engine or planning without implementation.
