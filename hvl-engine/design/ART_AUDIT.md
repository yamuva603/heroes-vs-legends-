# Fighter art audit

For Codex. Measured on the drawings the main game loads now, not the packed
sheets in `native-art`. Serve `hvl-engine` and open `design/art-audit.html` to
measure again (`?only=guy,astrid` for some fighters).

The game now draws Retro+ Stable (`core/retro-look.mjs`) at 960 × 540. The
problems below are in the drawings. Nothing in the code hides them, and no
hitbox, timing or anchor was changed.

## Size and resolution

One source pixel per stage pixel is ideal. Crispness is the average contrast
between neighbouring pixels, so higher is sharper.

| Fighter | Idle height | Source pixels per stage pixel | Idle crispness |
| --- | --- | --- | --- |
| Guy | 165 | 1.00 | 19 |
| Pulseforge | 156 | 1.00 | 29 |
| Vera | 149 | 1.00 to 3.09, 4 scales | 22 |
| Astrid | 179 | 1.29 to 2.62, 15 scales | 38 |
| Ronin-7 | 176 | 1.00 to 5.65, 5 scales | 18 |
| B | 164 | 1.42 to 3.00, 4 scales | 16 |
| B alter | 167 | 1.44 to 3.00 | 13 |
| Overload | 159 | 1.22 to 4.39, 11 scales | 14 |
| Lion Blade | 178 | 1.40 to 3.83, 14 scales | 22 |

Every idle stands within one pixel of the ground.

## Fix first

1. **Ronin-7, heavy punch.** Drawn from art 4.55 to 5.65 times too large, so
   it is blurrier than his other moves (12 against 18).
2. **Ronin-7, sabers.** They disappear in medium punch, heavy kick, special,
   throw and hit poses.
3. **Ronin-7, crouch.** Barely lowers: 87% of idle height, where most of the
   roster is 69 to 77%. Guy's is also high, at 85%.
4. **Vera, body.** Light punch, heavy punch, walk and throw show a slimmer body
   than idle. Idle, block and medium punch are softer (19 to 22) than light
   punch and heavy kick (32 to 33).
5. **B, both forms.** The softest art in the roster, most of all in crouch (9).
6. **Pulseforge, pixel size.** His pixels look chunkier than everyone else's.
7. **Overload, heavy punch.** The contact pose has no visible blade.
8. **Astrid, spear.** Missing in the medium punch hit pose.

## Feet off the ground line

Distances are in stage pixels. Some may be deliberate hops, so check the
intent before moving anything.

| Fighter | Drawing | Offset |
| --- | --- | --- |
| Ronin-7 | fang-drop startup, contact, recovery | sinks 8, 31, 9 |
| Astrid | knockdown, first frame (`mobility.png`) | sinks 12 |
| Astrid | crouching heavy punch, third frame (`specials.png`) | floats 9 |
| Astrid | starfall-dive, second frame | floats 8 |
| Lion Blade | crouching light kick, second frame (`normals.png`) | sinks 11 |
| Guy | dive-kick startup | floats 28 |
| Guy | falling-slash startup, contact | floats 11, 24 |
| Guy | sky-bolt startup, contact, recovery | floats 18, 11, 17 |
| Guy | detail-react-air-hit | floats 16 |
| Pulseforge | reactor-stomp startup, recovery | floats 26, 31 |
| Pulseforge | jet-hammer contact, recovery | floats 16, 27 |

B's first lotus-trip frame (`abilities.png`) is also much sharper than the rest
of that move (19 against 11).

## Packed sheets

The `native-art` sheets are not used by the game yet. They put every drawing at
one source pixel per stage pixel, which should settle the mixed scales in the
first table. They come from the same drawings, so missing weapons and changes
of body shape still need new art.

## After changing fighter art

Open `design/body-shapes.html` on the local server, save the file it offers and
put it in `core/`. It holds the outline of every drawing, which the body motion
(`core/body-motion.mjs`) uses for feet, reach and lean. A drawing it does not
know is still shown, just without that motion, and `tests/body-motion.test.mjs`
lists it.
