# Main roster and playtest

The game loads the published artwork through `core/live-render.mjs`. After a drawing or timing change, run `node design/ensemble/publish.mjs` from hvl-engine. Commit the updated `assets/roster/` files and `core/roster-data.mjs` together. Run `node --test tests/roster-art.test.mjs` to check frame timing, outlines, preload lists and assists. The normal offline build includes the published set.

## Review build

Run from hvl-engine with Node.

    node design/roster-showcase/build.mjs Roster-Playtest.html --ensemble-playtest
    node --test design/ensemble/test.mjs

Open Roster-Playtest.html in a desktop browser. Player and Rival start a new training match on selection. Use Roster-Playtest-Moves.html for individual sequences.

The ensemble uses its own combat clips for each form. The original-art toggle is disabled. Saved Studio projects are isolated from this build and temporary project edits expire on reload. Player options still use browser storage. The underlying game package retains its default resources for menus and tooling.

Each guard uses one planted stance with a one-pixel upper-body lift. The display filters bypass idle stretching and pose warping while keeping motion history for the next move. B's cloth and Astrid's wings have separate animation.

B (including Alter), Guy and Pulseforge use their individual playtest sets. Each remaining fighter uses a 4 by 4 source sheet. Rows contain guard and crouch poses, steps, flight and landing, then preparation, dash, contact and recovery. The packer isolates connected drawings before sampling them. Scale stays fixed per sheet. The floor and horizontal roots are registered in sheet.mjs. Astrid uses shoulder mounts for her existing wings.

The new strike sequences cover Violet Rush, Wingspear, Twin Thrust, Ember Rush and Gatebreaker. Gatebreaker retains the original active drawing for reach. Remaining attacks use the existing review art. The build applies presentation changes to display copies only.

Standing heavy attacks reuse whole weapon drawings for extension. Astrid uses the Dawn Lance pose, Ronin-7 uses Twin Thrust, Overload uses Ember Rush and Lion Blade uses the long claymore pose from cell 14. Each returns through its original contact drawing as a follow-through. No move inherits special effects or damage from its donor. Normal trails use the active move's actual box and remain fixed during hit-stop.
