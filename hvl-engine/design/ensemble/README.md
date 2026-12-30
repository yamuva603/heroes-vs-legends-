# Roster playtest

Run from hvl-engine with Node.

    node design/roster-showcase/build.mjs Roster-Playtest.html --ensemble-playtest
    node --test design/ensemble/test.mjs

Open Roster-Playtest.html in a desktop browser. Player and Rival start a new training match on selection. Use Roster-Playtest-Moves.html for individual sequences.

The ensemble uses its own combat clips for each form. The original-art toggle is disabled. Saved Studio projects are isolated from this build and temporary project edits expire on reload. Player options still use browser storage. The underlying game package retains its default resources for menus and tooling.

Each guard uses one planted stance with a one-pixel upper-body lift. The display filters bypass idle stretching and pose warping while keeping motion history for the next move. B's cloth and Astrid's wings have separate animation.

B (including Alter), Guy and Pulseforge use their individual playtest sets. Each remaining fighter uses a 4 by 4 source sheet. Rows contain guard and crouch poses, steps, flight and landing, then preparation, dash, contact and recovery. The packer isolates connected drawings before sampling them. Scale stays fixed per sheet. The floor and horizontal roots are registered in sheet.mjs. Astrid uses shoulder mounts for her existing wings.

The new strike sequences cover Violet Rush, Wingspear, Twin Thrust, Ember Rush and Gatebreaker. Gatebreaker retains the original active drawing for reach. Remaining attacks use the existing review art. The build applies presentation changes to display copies only.
