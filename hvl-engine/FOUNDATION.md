# Engine 003 foundation

The shipping project starts with its approved 1v1 content. Open **Studio → Configuration editor → Load examples** to add Sky Courier, alternate fighters, Hangar Annex and a team ruleset. In Play, select Sky Courier to try a second jump, an airborne Shift dash, a double-tap back dash, back charge followed by forward + Y, and holding then releasing K. The original key bindings still work for the original fighters.

Select **Command debugger** to see input rejection reasons, buffered matches, actions and combat cancel attempts for player one. In **Team versus**, L tags and F calls an assist for player one. Player two uses NumPad 7 and 8. Teams automatically advance to a living reserve after KO. Tag and assist cooldowns and remaining fighters are shown in the stage footer.

## Runtime configuration

| Section | Config and behavior |
| --- | --- |
| Commands | Add optional trigger (press, hold, release, direction), holdTicks, sequence, chordTolerance, consume, leniency or charge {direction,ticks,grace}. Button sequences require distinct simulation ticks. A directional double tap is a direction, neutral, direction motion. Charge measures contiguous simulation ticks in the requested direction. |
| Device settings | input.keyboard and input.controller each accept up to two per-player maps, keyed by KeyboardEvent code or gamepad button index. Null slots use defaults. Set deadZoneX and deadZoneY in [0,1), and opposites to legacy, neutral or up-priority. Edit these fields in the whole-project configuration view. |
| Movement | Define mobility.abilities under a fighter and map command actions to ability names. An ability can set posture, state, vx, vy, distance, duration, acceleration, gravity multiplier, momentum, direction, cost, cooldown, uses and allowed states. Use limits reset on landing. A move can also apply a movement component starting at a configured age. |
| State and animation | Define named states with duration, next, posture, optional movement/attack/defense permissions, interruptible, animation, entryEvent, exitEvent, and timed events. Commands can enter these states. Model clips accept visual-only speed and reverse. Use the existing model and base clip split to preserve gameplay timing. |
| Collision | Character and base-frame hurtboxes, move and base-frame hitboxes, and projectile hitboxes accept arrays. A region can set group, mask and invulnerable on hurt regions. The debug overlay draws every rectangle. Registration is once per move window or projectile. Visual model clips leave collision unchanged. |
| Combat | A move can define cancelRules with to, on (any, hit, block or whiff), from, until, meter, combo, airOnly and groundOnly. The original cancel array keeps its prior behavior. defense.airGuard and rules.juggleLimit opt into air guarding and an airborne hit limit. |
| Projectiles and effects | Projectiles can configure vy, gravity, acceleration and an optional visual clip. The shared effects map keys effect animation, life, color, scale, opacity and shake by emitted event name. |
| Teams | teamMode.rosters holds two arrays of one to three fighter IDs. Optional tagCooldown, assistCooldown, reserveRecovery and sharedMeter configure timers and transfer. A fighter's assist field names its reserve melee move. A tag clears the outgoing fighter's assists and projectiles. Reserves keep life and meter. |
| Audio | audio.events maps simulation event names to cues with src, optional volume and a channel of effects, voice or music. audio.master, audio.effects, audio.voice and audio.music scale playback. maxVoices limits simultaneous configured samples. Relative files must be shipped alongside the app or supplied as inline data. |
| Training | Project training.inputs is a normalized input tape with optional loop. Crouch and Spar dummies use ordinary inputs. A fighter's ai settings may set attack, cadence, range and guard. |

The playable Studio validates these fields through the shared project editor. Engine 003 publishes a separate replay version. Studio can read earlier project data and saves Engine 003 changes under its own storage key.

## Still open

- Assist vulnerability, multiple selectable assist types, tag animations and combined supers.
- Full state transitions and animation queues, separate effect tracks, collision priorities and pushbox groups, armor, throw escapes and configurable recovery choices.
- General resource pools, cinematic supers and extended entity interactions.
- Stage platforms and transitions, full HUD themes, looping stage music and audio priorities.
- Reaction and team AI, dummy recording controls, graphical collision and combat editors, and self-contained character asset packages.
