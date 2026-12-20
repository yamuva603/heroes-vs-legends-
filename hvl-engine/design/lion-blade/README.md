# The Lion Blade

## Ground control and anti-air specials

Open the [interactive fight preview](hunt.html) from the engine server to replay the new moves against Guy. Run `node design/roster/install.mjs` from the engine directory to rebuild the roster. The kit comes from [specials.mjs](specials.mjs). The normals and throws use the common layout. The four special attacks use Lion Blade's own clips, commands and cancel rules.

| Move | Right-facing P1 | Role |
| --- | --- | --- |
| Claymore Toss | Y or → + Y | Throw straight at chest height, then leap to the hilt. Crouching avoids it. |
| Sky Hunt | ↓ + Y or ↘ + Y | Intercept an airborne enemy, force a fall and chase the sword. Misses grounded opponents. |
| Shoulder Barge | ← + Y | Advance on the ground for one knockdown. Punishable if blocked. |
| King's Fall | B with 100 meter | Step forward and slam the claymore down through low guard. |

The two transparent 2D sheets in `assets/lion-blade` are generated from the gold armor art. The provisional clips use the wind-up, pitch, loft, drive, pounce and isolated sword on `hunt.png` plus horizontal reach, two catches, brace, barge and slam on `catch.png`. Existing gold armor poses cover guard transitions and the signature wind-up. No live 3D model is used.

The weapon flies for 16 simulation ticks. Four ticks after release the fighter launches into a ballistic arc. Near a wall the last few ticks steer the blade to the actual hand position. The sword stays visible after contact but can only damage once. The leap itself is vulnerable. Test with `node --test tests/lion-blade.test.mjs`.


The [playable version](../roster/README.md) wears full gold armor and has a dedicated roster slot. The studies below are earlier previews.

The current [gold armor study](gold/README.md) includes Ronin-7. Build the current game with `node pack-offline.mjs ../../../outputs/Myths-Ronin-7.html` before building the study. The gunmetal art below is retained as the original design reference.

## Original concept

Provisional heavy claymore study based on the supplied concept. The four transparent PNG sheets contain eight full-body drawings. The separate portrait is used in the HUD. The poses are 2D artwork created with the built-in image generation tool. No rig animation is baked into these files.

The interactive demo uses the game's renderer, Tokyo Station, and a private copy of the combat configuration. It borrows Pulseforge's base stats and replaces the idle, heavy attack, portrait, hurtbox and heavy attack timing in the preview. Only the guard and heavy attack are demonstrated. The fighter has no playable roster entry. The attack uses 15 startup ticks, five active ticks and 17 recovery ticks with nine ticks of hitstop on contact. Timing and reach are prototype choices.

Run `node design/lion-blade/build.mjs ../../../outputs` in hvl-engine to generate Lion-Blade.html and the gold atlas manifest. This also verifies hits and misses in both directions. Open the offline preview to replay, mirror or hold poses.

## Prompts

First sheet references the original design, Overload's approved guard and attack sheet and Pulseforge's ready pose. Further drawings use the first sheet as the character reference.

### guard-impact.png

Create the first two game-ready animation key drawings for THE LION BLADE, an original character. Reference 1 is the exact fighter to depict, preserve his face, build, equipment, colors. Reference 2 is the approved finished sprite artwork from this game. Match its exact drawing style, detailed hand-placed pixel shading, line weight, lighting, horizontal layout, human proportions, painterly light clusters on armor and cloth. Reference 3 blue boxer is another style reference from this roster. Depict only the warrior from ref 1.
One WIDE LANDSCAPE transparent PNG strip with exactly TWO separate full-body sprites of the same warrior at identical scale, both facing RIGHT. Both on the same baseline. Leave a fully transparent vertical gutter between them and ample clear transparent margins. Ensure the whole sword tip, cape and both boots are inside the canvas in both poses.
A mature tall imposing human male warrior with deep warm brown skin, short tousled black hair, broad jaw, dark close-cropped beard and moustache and a scar on cheek, stern focused expression. Powerful grounded adult proportions. Signature sculpted antique gold roaring lion head on the near shoulder visible in both. Worn dark gunmetal segmented armor with brown leather chest straps, some bare upper arm, articulated metal gauntlets, heavy steel boots, a narrow burgundy front tabard edged gold, a dark wine-red scarf continuing into a ragged long flowing cape. His one massive broad straight dark iron CLAYMORE has a bright sharpened silvery bevel, scratched flats, long dark wrapped grip and simple straight steel crossguard. No magic or glow.
Left sprite: a weighty ready guard facing right, feet planted wide, knees flexed. Both gauntleted hands holding the same sword by the long hilt in front of his waist with blade pointing diagonally up toward upper RIGHT ahead of him. Clear face. Cape draped down behind him sweeping LEFT.
Right sprite: same man in the forceful impact moment of a heavy descending cleave. Deep lunge facing right, front knee bent, rear leg stretched, shoulders and face drive powerfully forward, two hands extended gripping hilt just below chest height, long straight blade slashing out to RIGHT close to horizontal. Tattered cape flies back to LEFT. Same head size and blade width as first sprite.
Detailed late 1990s hand-drawn arcade pixel sprites with muscular organic anatomy, soft modeled pixel shadows, no 3D, no chibi, no flat vector art. Each must read at 170 pixels tall. No background, no text, no FX, no shadows on the ground, no panels, no extra objects or poses.

### overhead-finish.png

Create two new poses for this exact game sprite. Reference 1 is the finished sprite sheet whose art and identity must match exactly. Reference 2 original character sheet for costume. WIDE LANDSCAPE image, two full body sprites side by side on a common foot line with a clear gap. Each entire figure including blade and cape inside its half, EXTRA PADDING above sword tip and to right of each.
Left drawing: WIND-UP before the huge downward blow. Weight sunk onto back knee, both hands raised overhead gripping hilt, blade extends back diagonally UP LEFT over and behind his head. His determined eyes look forward to the right just under the raised arms. Feet spread wide, planted firmly, cape hangs and trails left.
Right drawing: END of the slash, a heavy low follow-through lunge facing right. Front leg bent, back leg extended, body leaning down over front knee, arms low, both hands gripping the hilt at thigh level in front of him and heavy blade sloping steeply downward to the lower right with tip just above the ground past toes. Tattered cape billowing up and back left.
Same mature muscular warrior with dark brown skin, tousled short black hair, close cropped black beard, cheek scar, stern face, gold lion head pauldron prominent on near shoulder, wine red tattered cape and scarf, dark armor with leather straps, segmented steel gauntlets with white wrappings above, dark metal boots and a burgundy tabard with gold crest. The giant long straight broad scarred steel claymore has a bright silver bevel, steel crossguard and long dark grip. Exactly one sword per figure held by both hands. No extra blades. Same pixel density, same small mature head and human proportions, sharp painterly 2D pixel art shading as reference 1. Keep generous transparent space including between figures, transparent PNG no ground shadows, no text or separators, no trails, no effects. Both face RIGHT.

### downswing-recovery.png

Produce two missing animation drawings for the same 2D fighting game sprites as reference 1 (exact visual master) and reference 2 (poses immediately before these). Wide horizontal PNG, two distinct drawings cut out side by side on fully transparent background. Keep a strip of completely clear space between figures and generous clear margins on all sides. ALL of each pose, including the entire cape, blade tips and soles, must fit in the image. Both on same baseline same scale.
LEFT: dynamic DOWNSWING just before the strike. He drives from the back leg into a deep forward step to the RIGHT. Both hands together in front of face above eye level, elbows bent. His single broad blade points diagonally UP and FORWARD toward the TOP RIGHT, angled about 50 degrees skyward. Sword tip is highest point. Cape streams back left. Face clear in profile right beneath the sword.
RIGHT: recovery to guard after landing a heavy hit. He straightens up to a grounded stance facing right precisely like first reference left sprite, but legs slightly more bent and BOTH hands hold sword slightly lower at belt height. Blade pointing to the RIGHT almost level, tip just below belt height, held clear of legs. Cape falling back down beside his rear leg.
Same mature muscular warrior with dark brown skin, tousled short black hair, close cropped black beard, cheek scar, stern face, gold lion head pauldron prominent on near shoulder, wine red tattered cape and scarf, dark armor with leather straps, segmented steel gauntlets with white wrappings above, dark metal boots and a burgundy tabard with gold crest. The giant long straight broad scarred steel claymore has a bright silver bevel, steel crossguard and long dark grip. Exactly one sword per figure held by both hands. No extra blades. Same pixel density, same small mature head and human proportions, sharp painterly 2D pixel art shading as reference 1. Keep generous transparent space including between figures, transparent PNG no ground shadows, no text or separators, no trails, no effects. Both face RIGHT.

### breath-lift.png

Create a companion PNG sprite sheet to reference 1, especially its left sprite, using the same exact warrior, face, build, claymore, cape and armor. Reference 2 is the final over-the-head wind-up that these new poses LEAD INTO.
One wide LANDSCAPE transparent sheet with exactly 2 separate full-body side-facing sprites side by side at common foot baseline and SAME body proportions as sprite 1 of reference 1. Both sprites are compact and upright, firmly planted and facing RIGHT. Keep clear empty padding right around all components including sword tips and boots.
LEFT sprite is the second breathing pose in an idle loop, very nearly identical to the LEFT ready sprite of reference 1. Same exact stance and arm position, both feet in same place, sword slopes up RIGHT at 35 degrees as before, only the knees flex a tiny bit, shoulders relax, his cape lifts and curls outward slightly to the left and chest lowers by a few pixels.
RIGHT sprite is mid-wind-up, shifting weight to the rear leg and STARTING to lift sword towards overhead stance in reference 2. Keep a broad stance with both feet on the same ground line. Both hands on the hilt high at eye level in front of the face, elbows out, the blade points almost straight up and slightly back to left above his head. He looks right. Entire sword visible.
Same mature muscular warrior with dark brown skin, tousled short black hair, close cropped black beard, cheek scar, stern face, gold lion head pauldron prominent on near shoulder, wine red tattered cape and scarf, dark armor with leather straps, segmented steel gauntlets with white wrappings above, dark metal boots and a burgundy tabard with gold crest. The giant long straight broad scarred steel claymore has a bright silver bevel, steel crossguard and long dark grip. Exactly one sword per figure held by both hands. No extra blades. Same pixel density, same small mature head and human proportions, sharp painterly 2D pixel art shading as reference 1. Keep generous transparent space including between figures, transparent PNG no ground shadows, no text or separators, no trails, no effects. Both face RIGHT.

### portrait.png

Create ONE square full bleed arcade game HUD portrait of THE LION BLADE for a character select tile and 54 pixel health bar icon. Reference 1 is his exact fighting game sprite; reference 2 is his original model sheet. Draw his head in a very tight close-up three-quarter view turned right with an intimidating composed expression, eyes fixed on the opponent. Mature warrior with warm brown skin, weathered cheek scar, thick eyebrows, short rough tousled charcoal-black curls, black neatly trimmed beard and moustache, angular jaw. Small glimpse of his signature antique gold roaring lion pauldron bottom left, rich wine-red scarf at bottom, atmospheric dark warm umber background. His face is the main focus, fills the center. Hair fits within the upper edge. Same high contrast painterly pixel art as reference 1, strong ink outlines, blocky highlights in clusters, clear at thumbnail size. No text, no frames, no logos, no typography, no grid. Only one head.
