# Engine 004 combat refinement

Engine 004 opens in **Combo practice**. Bolt and Cinder are temporary, original practice rigs. Their silhouettes, body poses and active reach bands are drawn from the simulation's pose and geometry. Choose **Training**, **Local versus** or **Team versus** to use approved fighters and saved Studio projects. The Combat Lab keeps its own fighter tuning, stage, move tables and default controls.

| Lesson | Inputs | What confirms it |
| --- | --- | --- |
| Ground chain | U → J → Y | Three hits in sequence while the dummy is in hitstun. |
| Launcher and air chain | S+Y → W → U → J | Crouching heavy punch connects, a jump follows the launch, and two aerial normals extend the same combo. |

Tap each follow-up after the previous hit, or press it slightly early and let the buffer hold it. Restart resets positions and lesson progress. Use 50% speed or Pause and Step to inspect timing. Toggle **Show collision boxes** for hurt, hit and push regions. **Show input history** shows recent inputs, facing-relative directions and commands awaiting execution.

## Mechanical changes

- Keyboard gameplay commands reach the simulation while a non-text control such as a diagnostic checkbox has focus. A direction tapped and released between rendered frames is kept for one simulation tick. Attack edges are queued through hitstop and motion recognition still uses facing-relative directions.
- Combat Lab normals use 3–6 ticks of startup, 3–4 active ticks and 7–12 recovery ticks. Its default button buffer is 15 ticks, and jump follow-ups use 18. The lab tries the next eligible command when the highest-priority nonexclusive candidate cannot act. The original project retains its command priority and frame data.
- Lab ground acceleration is 3.2 world units per tick squared, turn acceleration is 6, and air acceleration is 2.3. Ground dashes follow held direction and allow a normal from age two. A normal landing has no added recovery. Aerial normals allow steering when a direction is held. Jump canceling the launcher uses a tuned follow-up jump velocity.
- Light attacks freeze for four ticks. Heavies use five ticks and launchers six. Chainable attacks use limited horizontal pushback so follow-ups stay in range. Lab combos require continuing hitstun and have a six-hit airborne juggle limit.
- Active reach bands use the same move box dimensions as the collision check. Hit and block sparks are placed inside the confirmed overlap. A render frame collects contact events from every simulation step since the last draw so catch-up frames retain impact feedback. The lab camera follows horizontally and vertically more quickly and uses reduced impact shake.

## Compatibility and verification

No shipped fighter assets or authored base moves were replaced. Studio, project packages, asset tools, and legacy modes remain available. Engine 004 recordings use their own version and can read Engine 003 recordings. Run `node --test tests/*.test.mjs` and `node tests/browser.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"` from the engine folder. Generate a standalone build with `node pack-offline.mjs HVL-Engine-004-Combat-Play.html`.

Automated checks establish that the routes execute and contact feedback agrees with collision. The temporary poses, physical controller input and subjective fight feel still need human playtesting.
