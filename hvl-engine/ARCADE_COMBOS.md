# Arcade controls and verified combos

| Token | Default Player 1 key |
| --- | --- |
| LP | I |
| LK | J |
| HP | O |
| HK | K |
| Jump follow-up | W |

Guy uses Axe Kick on neutral O. Toward+O, Away+O and Down+O retain the cut, retreating cut and launcher. Toward and away always follow the fighter's facing.

- **236+LP** fires Crossbow Bolt or Reactor Burst. The motion is down, down-toward, toward, then LP on the last direction.
- **236+HP** fires Pulse Beam. It costs 40 meter.
- **214+LK** uses Guy's Smoke Veil, including retreat direction. The motion is down, down-away, away, then LK. It costs 30 meter.
- **P** and **B** remain the direct projectile and signature shortcuts. Default Player 2 and controller shortcuts are in the game command list.
- Hold crouch while a Crossbow Bolt or Reactor Burst passes. Pulse Beam remains blockable when crouched and cannot be ducked. A standing or airborne fighter can still be hit by bolts or bursts when their boxes overlap.

## Guy

| Route | Inputs | Result |
| --- | --- | --- |
| Jab into Crossbow | LP → LK → Toward+HP → 236+LP | 4 hits |
| Shin Kick Launch | Down+LK → Down+HP → W → air LP → air LK → air HK | 5 hits and knockdown |
| Plunging Blade Finish | Down+HP → W → air LP → air LK → air Down+HP | 4 hits and knockdown |
| Low Sweep Confirm | Down+LP → Down+HK | 2 hits and sweep knockdown |
| Retreat and Vanish | Down+LP → Away+HP → 214+LK | 2 hits, then a non-damaging Veil retreat |

## Pulseforge

| Route | Inputs | Result |
| --- | --- | --- |
| Reactor Ground Chain | LP → HP → HK → 236+LP | 4 hits |
| Uppercut into Jet Kick | Down+LK → Down+HP → W → air LP → air HP → air HK | 5 hits and knockdown |
| Cross into Pulse Beam | HP → 236+HP | 4 hits, including three Beam contacts |
| Rush into Pulse Beam | Toward+HP → 236+HP | 4 hits from mid-range |
| Low to Burst | Down+LP → Down+LK → HP → 236+LP | 4 hits |

Tap the next attack as the current hit connects, and keep holding Down through a crouching cancel. The game contains the same recipe list. These routes were executed from both player slots against a standing opponent. The seeded gaps and meter for each are in `combo-recipes.mjs`. Veil spends meter to disengage and does not count as a hit.

## Projectile tuning

Crossbow Bolt changed from 100 to 84 base damage, 8 to 10 ticks of startup, and 15 to 18 ticks of recovery. Speed is 14 and lifetime is 48 ticks, down from 15 and 75. Its point-blank muzzle check still works. Guy's four-hit jab route now does 212 damage. Reactor Burst keeps its original timing and damage. Duckability is configured per projectile using `projectile.duckable`.

The existing bots now look for an incoming duckable projectile before choosing a grounded neutral attack. Pulseforge can also punish visible mid-range recovery with Piston Rush. Old recorded projects retain their own projectile and motion data.
