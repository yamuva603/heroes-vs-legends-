# B playtest

From hvl-engine run

    node design/roster-showcase/build.mjs B-Playtest.html --b-playtest
    node --test design/b-playtest/test.mjs tests/body-motion.test.mjs design/motion-study/test.mjs design/roster-showcase/test.mjs

Open B-Playtest.html locally. The match starts in Training on Tokyo Station.
Use Art to compare the new and original visuals without restarting. CPU
restarts the match with Guy controlled by the computer or standing still.
Use B to transform. B-Playtest-Moves.html reviews the two sets of attacks.

The opt-in preview uses the stock match and body motion. New sheets supply
idle, footwork, jump, landing, the palm and transition poses. Other movement,
reaction and attack frames come from B's existing native-art sheets and
the roster move review. The alter palette is applied to the new cels at
pack time. Hair and sash tips have their own phase. The packer calculates
body outlines for the local preview only. No production character records,
other fighters, simulation or renderer sources are replaced.

If approved, preserve the frame identities used for gameplay and use the
display clips only for animation. Keep the new body outlines, both forms,
and their separate layers together when integrating. The review's inferred
projectile endings are for playtesting. See the roster-showcase notes.
