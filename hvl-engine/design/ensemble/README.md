# Roster playtest

Run from hvl-engine with Node.

    node design/roster-showcase/build.mjs Roster-Playtest.html --ensemble-playtest
    node --test design/ensemble/test.mjs

Open Roster-Playtest.html in a desktop browser. Player and Rival start a new training match on selection. Art switches between the stock renderer and the review artwork during the same match. Use Roster-Playtest-Moves.html for individual sequences.

B (including Alter), Guy and Pulseforge use their individual playtest sets. Each remaining fighter uses a 4 by 4 source sheet. Rows contain guard and crouch poses, steps, flight and landing, then preparation, dash, contact and recovery. The packer isolates connected drawings before sampling them. Scale stays fixed per sheet. The floor and horizontal roots are registered in sheet.mjs. Astrid uses shoulder mounts for her existing wings.

The new strike sequences cover Violet Rush, Wingspear, Twin Thrust, Ember Rush and Gatebreaker. Gatebreaker retains the original active drawing for reach. Remaining attacks use the existing review art. The build applies presentation changes to display copies only.
