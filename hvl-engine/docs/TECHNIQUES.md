# Roster techniques

The 42 techniques have 4 dedicated body drawings each. B’s Crimson Alter has 16 additional drawings. Open [the animation viewer](../design/roster/abilities.html) on the game server to inspect all 46 sequences at match speed or frame by frame. The viewer isolates body animation and Astrid’s wings. Movement, hit stop, projectiles and effects run in matches.

The sheets live in each fighter’s asset folder. Each numbered row reads left to right. The project stores a crop and foot origin per drawing, so grid cells need not be the same size. Multi-hit attacks use separate drawings for each contact. Frame holds follow the original startup, hit windows and recovery. Keep the clip timing, Gatebreaker hitboxes, Astrid’s wing mounts and B’s alternate pose keys when updating the drawings.

Directions are relative to the opponent. 6 is forward, 4 back, 2 down, 3 down-forward and * any. Shortcuts with a direction take priority over a neutral button. See Pause → Move List for controls.

| Fighter | Move | Input | Sheet and row | Effect |
|---|---|---|---|---|
| Guy | Heel Snare | 2 special | abilities.png · 1 | Slide below a standing guard and sweep the ankles. |
| Guy | Mist Reversal | 4 special | abilities.png · 2 | Catch a direct strike and answer with Advancing Cut. |
| Guy | Twin Cut | 6 mp | abilities.png · 3 | Step in with a jab and sword slash. |
| Guy | Sky Bolt | 2 special air | abilities.png · 4 | Kick back in midair and shoot diagonally down. |
| Guy | Reed Vault | 6 mk | abilities.png · 5 | Drive a knee into an overhead axe kick. |
| Pulseforge | Vent Sweep | 2 special | abilities.png · 1 | Vent energy along the floor and sweep forward. |
| Pulseforge | Flux Guard | 4 special | abilities.png · 2 | Convert a direct strike into Pulse Blast. |
| Pulseforge | Piston Cycle | 6 mp | abilities.png · 3 | Chain a jab, cross and knee while advancing. |
| Pulseforge | Jet Hammer | * special air | abilities.png · 4 | Boost horizontally into a hammerfist. |
| Pulseforge | Core Ignition | 6 mk | abilities.png · 5 | Knee into an uppercut. Jump to pursue. |
| Vera Strike | Ribbon Slide | 2 special | abilities.png · 1 | Slide into a fast low spinning sweep. |
| Vera Strike | Feint Kick | 4 mk | abilities.png · 2 | Step away and catch a chasing opponent with a long kick. |
| Vera Strike | Orchid Chain | 6 mk | abilities.png · 3 | Knee, high kick and spinning finish. |
| Vera Strike | Petal Step | 6 mp | abilities.png · 4 | Pass through with a backfist to change sides. |
| Vera Strike | Sky Split | * special air | abilities.png · 5 | Carry an air knee into a heel drop. |
| Astrid | Oath Wall | 4 special | abilities.png · 1 | Parry a direct strike with Celestial Thrust. |
| Astrid | Horizon Sweep | 2 special | abilities.png · 2 | Sweep low from outside punching range. |
| Astrid | Dawn Lance | 6 mp | abilities.png · 3 | Two spear thrusts carry the opponent backward. |
| Astrid | Halo Lift | 6 mk | abilities.png · 4 | Launch with the spear and jump after the target. |
| Ronin-7 | Wire Cutter | 6 mk | abilities.png · 1 | Two low cuts punish high guard. |
| Ronin-7 | Servo Riser | 4 mp | abilities.png · 2 | Spring up under a jump-in and follow with a jump. |
| Ronin-7 | Rotor Fang | * special air | abilities.png · 3 | Cut twice while gliding forward. |
| B | Lotus Trip | 6 mk | abilities.png · 1 | Hook the ankle, then sweep the supporting leg. |
| B | Palm Break | 6 mp | abilities.png · 2 | Step forward from palm to elbow. |
| B | Moonrise | 4 mp | abilities.png · 3 | Lift with a rising strike and jump to pursue. |
| B | Falling Seal | * special air | abilities.png · 4 | Drift back and cast a diagonal magic seal. |
| Overload | Cinder Wake | * special | abilities.png · 1 | Skim a red energy blade along the ground. |
| Overload | Ember Rush | 6 hp | abilities.png · 2 | Close with a hilt strike into a sword cut. |
| Overload | Split Flare | 6 special | abilities.png · 3 | Drive the sword through the opponent and switch sides. |
| Overload | Flare Rise | 3 special | abilities.png · 4 | Rising sword launcher. Jump to follow. |
| Overload | Ash Vault | 2 hk air | abilities.png · 5 | Plunge down with a falling sword cut. |
| Overload | Redline Break | * signature | abilities-ii.png · 1 | Spend 50 meter on three advancing sword strikes. |
| Overload | Heat Sink | 4 special | abilities-ii.png · 2 | Catch a direct strike with Crimson Slash. |
| Overload | Scorch Line | 2 special | abilities-ii.png · 3 | Slide forward with a low knockdown. |
| Overload | Brand | 6 mp | abilities-ii.png · 4 | Build 28 meter on hit to fuel Redline Break. |
| Overload | Flash Cut | * special air | abilities-ii.png · 5 | Two horizontal cuts from an air boost. |
| Lion Blade | Lionheart Parry | 4 mp | abilities.png · 1 | Brace against direct strikes and counter with Lion Cleave. |
| Lion Blade | Gatebreaker | 6 mp | abilities.png · 2 | Gauntlet check into a heavy downswing. |
| Lion Blade | Iron Reap | 6 mk | abilities.png · 3 | Catch a retreat or standing guard with a long low sweep. |
| Lion Blade | Crown Breaker | 4 mk | abilities-ii.png · 1 | Hold position and swat jump-ins directly above the helmet. |
| Lion Blade | Siege Heel | 6 hk | abilities-ii.png · 2 | Step into a slow overhead boot against low guard. |
| Lion Blade | Anvil Drop | 2 special air | abilities-ii.png · 3 | Crash straight back to the ground. Long recovery on landing. |

B’s four new techniques become Reaper Spiral, Blood Cross, Blood Moon and Ember Rain in Crimson Alter. Their matching rows are in `assets/b/alter/abilities.png`.
