# Ronin-7 Palette Guide

This is a visual-only guide for Ronin-7 (`synth-dual-saber`). It does not
change moves, animation timing, hitboxes, AI, or roster logic. Claude's
gameplay implementation remains the source of truth for combat behavior.

![Palette reference sheet](references/ronin7-palette-sheet-v1.png)

The sheet is a visual reference for the four approved recolors. It is not a
replacement animation atlas and should not be imported as gameplay art.

## Shared invariants

Every palette uses the same:

- body, helmet, cloak cut, saber shapes, and silhouette;
- animation frame names, anchors, timing, and collision boxes;
- red-reflection placement logic, with the glow color changed only when the
  palette explicitly changes saber color;
- dark trousers, gloves, and rugged boots as the grounding elements.

Do not redraw poses for a palette swap. Recolor the source sprite or apply a
deterministic color-remap layer.

## Approved palettes

| ID | Use | Cloak outer | Cloak lining | Metal | Saber glow | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `default` | Primary identity | `#171417` | `#6f111c` | `#4d4a4b` | `#ef2638` | Black cloth, blood-red lining, red sabers |
| `ash` | Neutral alternate | `#2b2b2e` | `#b9b6b2` | `#77777a` | `#ff5a64` | Desaturated cloth with pale lining |
| `violet` | Night alternate | `#151318` | `#4b1d6e` | `#3e3a4a` | `#a24dff` | Violet energy; keep skin and cloak texture unchanged |
| `gold` | Prestige alternate | `#241b14` | `#8a6a28` | `#746040` | `#ff6a2a` | Brown-black cloth and muted gold lining |

## Recolor rules for AI and artists

1. Preserve the dark skin tone and bare chest across all variants.
2. Preserve helmet damage, visor shape, cloth tears, belt straps, and boot
   details; recolor them, do not redesign them.
3. Keep the saber core near-white and apply the variant glow around it.
4. Keep the cloak's rough woven texture visible; never make it a smooth latex
   or hard-metal surface.
5. Keep the raised-saber/low-saber assassin crouch identical in every preview.
6. Do not introduce cyan reactor lighting, extra weapons, armor plates, a hood,
   or a different face shape.

## Selection-screen presentation

Show four small previews using the same stance reference:

`Default` · `Ash` · `Violet` · `Gold`

The selected palette can change the nameplate accent and saber glow. It must
not change gameplay statistics or make a palette appear to have a different
hurtbox.

## Current implementation status

The palette metadata is present in `project.json`. Runtime color application
and selection-screen controls are a separate presentation task. This guide is
safe to consume now because it does not require duplicate animation sheets.
