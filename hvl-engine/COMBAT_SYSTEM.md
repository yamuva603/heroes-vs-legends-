# Combat system

Moves and hit detection are evaluated in `core/engine.mjs`. Set `"startup":3,"active":9,"windows":[[3,5],[9,12]],"advance":3` for an advancing move with two active windows. Use `hitboxes` and `hurtboxes` arrays for world-space regions. A visual model swap does not scale them.

For an example of hit-confirm routing, set `"cancelRules":[{"to":"special","on":"hit","from":4}]`. View the command debugger in Play or inspect a recorded session to see the result.
