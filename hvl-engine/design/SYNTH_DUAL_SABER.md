# Synthetic Dual-Saber Fighter — Design Brief

**Status:** concept draft; do not add to the playable roster until the sprite
sheet and move coverage are approved.

**Working ID:** `synth-dual-saber`

**Public game:** Myths & Mayhem  
**Internal engine:** HVL

## Visual reference

![Concept reference](references/synth-dual-saber-concept-v1.png)

The image is a generated concept reference, not final game art. It establishes
the silhouette, materials, cloak treatment, helmet coverage, and weapon color.
Artists and AI tools should preserve the written constraints below even if the
reference is later replaced.

## Core identity

An original Black male synthetic swordsman with a human athletic build and
subtle engineered details. He should look like a hardened wandering fighter,
not a clean military android or a copy of an existing film/game character.

### Non-negotiable features

- Short black buzz cut.
- Dark skin visible on the neck, shoulders, arms, and the uncovered part of
  the face.
- Bare muscular chest; no shirt, chest plate, or exposed glowing reactor.
- Rugged segmented metal helmet covering most of the face, with a narrow visor
  slit, asymmetrical plates, dents, scratches, and a broken side section.
- Heavy black cloth cloak draped over one shoulder, with a dark red lining,
  rough weave, torn/frayed edges, and split rear panels.
- Two red energy sabers, one in each hand. Both weapons must remain readable in
  combat poses.
- Dark practical trousers, worn straps, gloves, and rugged boots.

## Style and palette

Use detailed 2D arcade fighting-game art with bold silhouettes, readable poses,
strong contact shadows, and controlled red rim light. Keep the materials
weathered and tactile rather than glossy or overly futuristic.

Suggested palette:

| Role | Color |
| --- | --- |
| Cloak outer cloth | `#171417` |
| Cloak lining / saber glow accent | `#6f111c` |
| Worn metal | `#4d4a4b` |
| Dark trousers and boots | `#1c2027` |
| Skin | natural dark-brown range; do not tint red |
| Saber core | `#fff1f1` |
| Saber glow | `#ef2638` |

Red is reserved for the sabers, cloak lining, and small reflected highlights.
Do not add cyan reactor lighting, large neon circuitry, a full armored torso,
or a permanent energy aura.

## Silhouette and animation rules

- Keep the shoulders, head, cloak edge, and two saber tips readable at the
  gameplay camera distance.
- The cloak may trail, fold, and flare during movement, but must not hide both
  hands or the opponent-facing saber.
- The helmet must remain identifiable from the front, back, and mirrored side.
- Sabers should have a consistent blade length and red color across all frames.
- Preserve a fixed ground anchor and consistent body height; never resize an
  attack pose to avoid clipping.
- Use clear anticipation, active extension, and recovery silhouettes for every
  attack. Avoid reusing the idle pose as an attack frame.

## Color variants

Variants change palette only. They do not change hitboxes, frame timing, body
proportions, or animation names.

1. **Default:** black cloth, red lining, red sabers.
2. **Ash:** charcoal cloth, pale gray lining, white-red sabers.
3. **Violet:** black cloth, violet lining, violet sabers.
4. **Gold:** brown-black cloth, muted gold lining, amber-red sabers.

Store variants as palette metadata (for example `paletteVariants`) instead of
duplicating character definitions or PNG frame sets.

## Required production set

Before roster integration, produce transparent PNG frames for:

- Idle, walk forward/back, dash, backdash, crouch, jump, and land.
- Guard, low guard, air guard, hit, low hit, launch, fall, knockdown, and rise.
- Standing LP/HP/LK/HK, crouching LP/HP/LK/HK, and aerial LP/HP/LK/HK.
- Neutral throw, reverse throw, air throw, and recovery roll.
- At least two distinct dual-saber specials and one launcher route.
- Palette previews for all approved variants.

Proposed source canvas is 256×256 or larger when a saber or cloak would clip.
Use transparent backgrounds, no borders, no labels, no watermarks, no baked-in
hit effects, and a shared standing ground anchor.

## AI implementation guardrails

When generating or editing frames, describe this character as the
`synthetic-dual-saber` fighter and reference this document. Do not introduce a
hood, full-face smooth visor, chest armor, shoulder gun, cape-like superhero
silhouette, cyan reactor, or extra weapon unless this brief is explicitly
updated first.

The concept is ready for an animation sheet pass, not yet ready for `project.json`
or a Roblox asset upload.
