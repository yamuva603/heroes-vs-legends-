# Layered signature animation

The body, weapon and collision timing come from the approved roster sheets.
`core/showtime.mjs` splits existing holds into exposures without shifting any
body pose. `core/costume.mjs` draws separate effects and hair, cape or sash
details at measured attachment points. The layers follow mirroring and
alternate colors, and use simulation age so they freeze during hitstop.
Unregistered poses, custom models and the independent Crimson Alter form
retain their source art. No separate 3D mannequin or replacement skin loads.

| Move | Layered exposures | Moving detail |
| --- | --- | --- |
| Smoke Veil | 10 | Sash ends and smoke |
| Pulse Beam | 10 | Belt cloth and radial flares |
| Violet Rush | 10 | Hair and trailing rays |
| Ascension | 8 | Loose hair and rising sparks alongside the existing wings |
| Twin Fang Rush | 10 | Torn cape strands and crossed trails |
| Alter Awakening | 10 | Sash and orbiting shards |
| Redline | 12 | Coat tails and rising heat |
| King's Fall | 12 | Cape tips and impact spray |

All eight are provisional composites. Extra full-body in-betweens still
require illustration. The underlying bodies retain their original drawings,
including the held punch of Pulse Beam and the held dash of Twin Fang Rush.
Any replacement body frames need fresh attachment measurements. The
registration test in `tests/expansion.test.mjs` checks every exposure in both
palettes and the original body timing at every tick.
