# Team system

Load Studio examples and select **Team versus** to try the two rosters in `demo.mjs`. **Team practice (2v2)** uses the same two-character rosters with training health/meter and the selected dummy behavior, so tags and assists can be rehearsed without a round timer. In team modes P and ;/NumPad 7 tag; L and F/NumPad 8 call a reserve assist. A knockout advances to the next living reserve.

P/L are contextual partner buttons: regular 1v1 keeps P as the character special and L as throw. An explicit project.input.keyboard remap always takes precedence, so teams can choose different buttons in Studio.

`core/engine.mjs` reads settings such as `"teamMode":{"rosters":[["guy","pulseforge-reactor"],["pulseforge-reactor","guy"]],"tagCooldown":150,"assistCooldown":280}`. Use IDs present in your project and add more IDs to each roster for tag and assist play.

Tagging is now a readable simulation transition. The incoming fighter enters from the active fighter's facing side over `tagEntryDuration` ticks and `tagEntryDistance` world units. The incoming fighter is protected from hit resolution for the longer of the entry duration and `tagInvulnerability`; projectiles and assists from that side are cleared on the swap, and the incoming fighter cannot call an assist during entry. When the entry completes, the fighter returns to idle and emits `tag-entry`. Forced KO replacements use the same entry protection so a reserve cannot be hit before it becomes controllable.

The default values are 10 ticks, 90 world units and 8 ticks. Dedicated tag cels can be added later; the renderer currently reuses each fighter's authored dash silhouette for `tag-in` so no placeholder art is introduced.
