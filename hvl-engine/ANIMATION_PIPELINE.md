# Animation pipeline

Select a fighter in Studio and export its artwork checklist as text or JSON. `core/content-tools.mjs` derives entries from built-in states, custom states, movement abilities and current moves. Add `"animationRequirements":{"newMove":{"frames":6,"directions":["left","right"],"placeholder":true}}` to declare an art target. The report uses declared placeholders and missing references. It does not infer visual consistency from pixels.

Use the existing anchor guide and onion skin before approving frames. Preserve source files. Crop and frame bounds remain directly editable in the configuration editor. Automated silhouette, clipping and palette comparison remain open.
