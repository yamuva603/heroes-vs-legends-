# Astrid

Astrid is the Legend roster fighter: a deliberate, mid-range spear user with strong low control and a meter-gated aerial stance.

`B`/signature activates `ascension` for 105 simulation frames at a cost of 40 meter. During that state, vertical steering is enabled and `wingspear` is available as a flight-only overhead knockdown. The engine clears flight immediately when Astrid is hit, keeping the defensive ability counterable.

`236+LP` throws a separate duckable Celestial Spear projectile with its own spear sprite. Grounded normals, low attacks, launch, throws, aerial normals, reaction states and recovery are all authored in the same schema as Guy, Pulseforge and Vera.

The current art set is transparent, fixed-anchor PNG arcade art refreshed from the supplied Astrid build. The cleanup pass removes colored composite halos and neighboring-cell fragments, including the prone frame. Astrid is calibrated to `scale: 0.84` beside Guy; the refreshed idle and recovery presentation uses the updated ready/idle cels without changing combat tuning. Spear and wing energy are rendered as engine effects, not baked into the base body cels.

The reusable cleanup tools are `../cut-astrid-sheets.cjs` for a fresh source-sheet cut and `../reclean-astrid-assets.cjs` for a safe repeat pass over already-cut PNGs. The latter is intentionally separate because it does not alter the supplied source sheets.
