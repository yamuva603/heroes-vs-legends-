# Team system

Load Studio examples and select **Team versus** to try the two rosters in `demo.mjs`. L and NumPad 7 tag. F and NumPad 8 call a reserve assist. A knockout advances to the next living reserve.

`core/engine.mjs` reads settings such as `"teamMode":{"rosters":[["pulseforge"],["velastrike"]],"tagCooldown":150,"assistCooldown":280}`. Use IDs present in your project and add more IDs to each roster for tag and assist play.

Tagging is now a readable simulation transition. The incoming fighter enters from the active fighter's facing side over `tagEntryDuration` ticks and `tagEntryDistance` world units. The incoming fighter is protected from hit resolution for the longer of the entry duration and `tagInvulnerability`; projectiles and assists from that side are cleared on the swap, and the incoming fighter cannot call an assist during entry. When the entry completes, the fighter returns to idle and emits `tag-entry`. Forced KO replacements use the same entry protection so a reserve cannot be hit before it becomes controllable.

The default values are 10 ticks, 90 world units and 8 ticks. Dedicated tag cels can be added later; the renderer currently reuses each fighter's authored dash silhouette for `tag-in` so no placeholder art is introduced.
