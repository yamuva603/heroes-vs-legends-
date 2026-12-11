# Asset management

`core/assets.mjs` resolves legacy paths, inline data, and stable IDs. For example, set `"assets":{"atlas":{"source":"assets/pulseforge.png"}}` and reference it from a frame with `"image":"asset:atlas"`. Replacing the registry entry updates all users. Rename rewrites tracked references. Import from Studio validates image decoding and size.

The asset audit reports unknown registry IDs, unused IDs, duplicate source references and failed image probes. Runtime sprites and audio cues use the shared resolver. Portrait and font references can be packaged, but those assets still need runtime interfaces for display. Portable packages embed referenced bytes once per source and rebase conflicting IDs on import. Keep original master art outside processed runtime assets.
