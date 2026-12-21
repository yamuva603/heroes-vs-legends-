# CPU scouting

## Roster technique coverage

Run `node scout-techniques.mjs` from `hvl-engine` to play all eight fighters on both sides at four opening distances per difficulty. The 224 rounds per difficulty use the same combat tuning and input path as a match. The script reports 42 techniques plus B's four Crimson variants. Use `node scout-techniques.mjs easy --extended` for 120 additional rounds involving Lion Blade or Overload, including mirrors. These longer startups give Easy more chances to counter.

Starts count successful commands. Hits and blocks count individual contacts, including multiple strikes per move. A counter switches into its reply on success, so check the counter column. A landing, interruption or successful parry can end a clip before recovery. Drawings seen counts poses reached by the simulation, without checking the actual image files.

## Guy versus Pulseforge

## Watch the matchup

In **Local versus**, pick Guy and Pulseforge and check **Player 1 adaptive bot** and **Player 2 adaptive bot**. Pause and step through the match with **Step**. Enable **Show input history** to see the CPU inputs for both players. Gameplay recording and replay work with the two bot flags. In Training, the Player 2 bot checkbox overrides the selected dummy behavior. Uncheck it to resume guard or movement drills.

Both bots use the same input path as a player. Guy confirms a jab or low kick into his uppercut, jumps after it, then routes into Air Side Kick at close range or Plunging Blade as a farther option. Pulseforge can use Meteor Fist into Jet Kick or Piston Cross into Arc Kick. Guy's Air Side Kick now ends in a knockdown like Pulseforge's Jet Kick.

## Verified manual route

**S+J → S+O → W → air I → air J → air K** is Guy's five-hit close route. The first hit is a shin kick, the second is the launcher, and the last is the knockdown. Input W on confirmation, then wait until Guy is airborne before pressing I.

## What the bots exposed

The first point-blank trial produced a 22-hit string with repeated Guy relaunches. The attacker was holding away during its own hitstop. That could enqueue a backdash, which delayed the bot's jump and finisher. The attacker now leaves directional input neutral during that freeze and confirms the next action when play resumes.

| Trial | Guy maximum | Pulseforge maximum |
| --- | --- | --- |
| Default spawn | 5 | 6 |
| Point blank | 5 | 6 |
| Long range, reversed sides | 5 | 1 |

These are deterministic spot checks. At long range Pulseforge tagged Guy with Reactor Burst twice and never reached his launcher route. The next scouting pass should test when Pulseforge should follow a burst with Piston Rush, and whether Guy can punish that approach. The sample combines distance and reversed sides, so neither variable on its own is isolated. Rerun the report with `node scout-bot-match.mjs results.json`. Recording a CPU match gives tick-level actions for slower review.

## Pulseforge art cleanup

New cuts show a grounded shin-hit flinch, low kick chamber, and low sweep recovery. Both fighters still use grounded recoil for light lows and knockdown for the heavy sweep. Pulseforge's move timings and active hitboxes are preserved. The three-cut transparent source was generated with the built-in ImageGen tool using his existing reaction sheet as a reference. The prompt specified a right-facing grounded shin flinch, crouching knee chamber and low kneeling sweep recovery, with no shadows, backgrounds or external energy. The new source file is `low-pass.png` beside the combat and reaction sheets used by the cutter.
