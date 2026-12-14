# B • Two fighting styles

Normal B leads with his left hand. Wing Chun palms, Muay Thai elbows and kicks keep the sword on his back until Crescent Iai. Crimson Alter uses a drawn blade for normal attacks and can cancel into magic on hit.

| P1 input facing right | Normal | Crimson |
| --- | --- | --- |
| I, Y, J, K | Palm, elbow, teep, roundhouse | Draw, cleave, low cut, arcing cut |
| A + H | Still Water | Blade Reversal |
| H | Violet Blast | Cinder Fall |
| S + H | Two-handed Arcane Lance | Crimson Lance |
| D + H | Chain Palms | Crimson Flurry |
| S + D + H | Crescent Iai | Crimson Iai |
| B | Awaken at 100 meter | Cataclysm at 50 meter |

Swap A and D when facing left. Try I, Y, then S + H as each strike connects. The counter has 2 ticks of startup, 10 active ticks and 18 recovery ticks. It answers direct strikes, leaving B vulnerable to throws and projectiles. Cinder Fall travels level for 10 ticks before gravity takes over. The fire lasts 84 ticks and can hit every 18 ticks. The shorter blade and smaller guard are cosmetic.

## Art review

All 41 clips are provisional. Their 141 frames per form use a 440 × 340 canvas and a common foot anchor at (220, 280). The styles folder preserves this intake separately from earlier source art. Some frames repeat, especially the Crimson idle and throw transitions. The engine mirrors side changes, so hand placement still needs a visual review on both sides.

Run the Node regression suite from the repository root with `node --run test`. For manual review, choose Training, select B and enable infinite meter. Compare the guard, cross sides, trigger a counter and test the flame both on direct contact and when the blast misses.
