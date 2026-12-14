# B — reference-faithful sprite rebuild

## Canonical art
- **Primary identity:** `source/b-stance-purple-v1.webp`.
- **Secondary references:** `source/b-base-and-alter-v1.webp`, `source/b-keyposes-v1.webp`, `source/b-keyposes-v2.webp`.
- **Historical comparison only:** `source/b-model-sheet-v3.png`. It depicts crossed weapons and must not serve as the geometry source for the new one-katana rig.
- Preserve the originals byte-for-byte.

## Locked character identity
Young clean-shaven face, vivid purple dreadlocks with gold ornaments, slim athletic build, flowing saturated purple robes, lavender waist sash and gold-trimmed boots. Open forward palm, rear hand guarding. Exactly **one** waist-mounted, sheathed katana; no back-mounted crossed swords, oversized plating, beard, or bulky armor. The katana must stay consistently at the same hip until drawn. The alter changes the purple fabric, hair, magic and eyes toward crimson, but retains his physique, facial features, gold trim, and katana.

## Blocking issue before exporting frames
The existing `design/b/cutout-rig.mjs` is not yet reference-correct. Its `SOURCE`, `STANCE_CROP`, `GROUND`, `JOINTS` and `PARTS` polygons are all measured against `b-model-sheet-v3.png` with crossed back swords. Simply changing `SOURCE` to the WebP creates invalid crop and joint positions. **Re-measure the geometry against the primary WebP before exporting any frames.** Move the sword grip to the waist-mounted sheath; edit the on-sheath rendering so the weapon remains in place throughout non-sword moves; do not draw an extra tube/sword on the back. Verify front/rear arm occlusion. The renderer should reject an unmatched source configuration instead of silently using the old model.

## Animation coverage
Maintain the existing `arcane-katana-mage` combat schema and 60Hz timings in `design/b/build-entry.mjs`. Generate individually framed transparent PNGs, fixed anchor and scale, with in-betweens, active pose silhouettes and full recovery:
- locomotion: idle, forward/back walk, dash/backdash, crouch, jump rise/apex/fall, land;
- defense/reactions: standing/low/air block; standing/low/air hit, launch, fall, knockdown, rise, roll;
- normals: palm LP, iai HP, snap LK, roundhouse HK, crouching LP/LK/HP/HK and four air normals;
- throws: ground/reverse and air/reverse;
- specials: Arcane Motes, Violet Flurry, Arcane Lance, Crescent Iai, Alter Awakening, Crimson Cataclysm;
- alter version of every applicable base pose.

Use no sudden changes of face, hair, sash, boots, sword count, body mass, silhouette scale, or foot baseline. For sword moves, the single waist sheath is empty while the katana is drawn, then restores after the recovery pose. In slow-motion inspection, verify sword and hand contact and robe/sash continuity.

## Export QA
`design/b/cutout.html` is a preview and optional uploader, not an offline PNG exporter by itself. Validate the actual transparent outputs in `assets/b/`, with `alter/` variants, preview animations at gameplay speed, and run relevant `tests/` and browser regression tests before integration. Preserve the existing timing, commands, and hit boxes unless deliberate measured visual adjustments are required. Do not claim sprites are finished until the PNGs exist and have passed art and runtime checks.
