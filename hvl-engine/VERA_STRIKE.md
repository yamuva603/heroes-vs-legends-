# Vera Strike, first playable pass

Vera is the lightweight rushdown fighter described in the design brief. Her dark skin, purple-accented locs, ivory trousers, black boots, purple sash and light silver/charcoal armor distinguish her from Pulseforge. Vera walks at 6.1 units per tick compared with Pulseforge's 5, accelerates faster, and has 965 life compared with his 1,080. The original Velastrike stays a separate fighter.

| Input | Standing | Crouching | Air |
| --- | --- | --- | --- |
| I / LP | Needle Jab | Low Feint Jab | Flip Jab |
| J / LK | Quick Knee | Ankle Tap | Rising Air Knee |
| O / HP | Spinning Backfist | Spring Uppercut | Flying Backfist |
| K / HK | Whip Kick | Low Spin Sweep | Violet Heel Drop |

- **B or 236+HK** uses **Violet Rush**. Costs 30 meter. It is a forward-moving strike with six startup ticks, seven active ticks and thirteen recovery ticks. Chain into it on a standing HP hit. On hit, it can extend into LK.
- **P or 236+LP** uses Violet Spark, a separate duckable projectile. **Shift** dashes on the ground and provides one Air Boost per jump.
- Vera uses the shared directional throws, high/low/air guard, throw escape and recovery roll rules. Whip Kick is her team assist. She can tag in with a configured roster using her character ID, vera-strike. The default Team versus rosters still use Guy and Pulseforge.
- Try **I → O → B → J**. The in-game Verified combo routes list has five tested Vera routes and their arcade motion inputs.

## Art handoff

24 dedicated right-facing source cels were cut to 320×256 transparent PNGs at anchor [144,236]. The body art and violet rush effects are separate. The cut tool removes low-alpha sheet residue. Its combat and reaction crop manifests reproduce those PNGs. The source sheets were created with the built-in ImageGen tool. The first prompt requested stance, movement, all ground attacks and air/rush contact in a 4×4 grid. The second requested grounded and airborne reactions, knockdown, rise, grab and air knee in a 4×2 grid. Both use the same purple, silver, ivory and charcoal character brief.

Provisional clips include idle and walk, air guard, low guard, backdash, land, recovery roll, air heavy punch, directional throw variants and Violet Spark. The current CPU uses the shared fight policy. Vera has no dedicated CPU route scorer yet. Further artwork should add the contrasting air heavy pose, additional walk and jump cels, dedicated guard and roll, and more startup/recovery detail on the spin moves.

## Violet Dive and sharper key poses

**Air Down+K** does **Violet Dive**, a descending overhead kick. Press it while Vera is still high enough to complete startup. It knocks down on hit and has 11 ticks of landing recovery. Normal air K and grounded Down+K still select their existing moves.

**P or 236+LP** fires **Violet Spark**. Its distinct windup, palm release and recovery replace the reused rush pose. The violet projectile stays separate from the sprite and can still be ducked. **B or 236+HK** remains Violet Rush.

The sharper idle, three Spark cels, and two Dive poses were generated with built-in ImageGen using Vera as the character reference and Pulseforge only as the pixel-art reference. The final prompt called for six right-facing transparent cels, with discrete hard-edged pixel shading and no baked-in effects. Cut the sheet with the existing Vera cutter and sharp-crops.csv. Older normal, walk and reaction sprites have not been redrawn in this pass.

## Violet Crescent and Phantom Spin

- **Violet Crescent — 623+HK, or Down-Toward+Special.** A rising crescent flip kick for anti-air (4/6/21) that knocks down. Low Feint Jab and Ankle Tap cancel into it on hit.
- **Phantom Spin — 214+HK, or Toward+Special.** A forward-travelling three-hit spinning kick (7/15/14, 70-tick cooldown). Whip Kick cancels into it on hit. Back+Special is still Violet Spark.
