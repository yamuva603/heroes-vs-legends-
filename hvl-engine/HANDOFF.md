# Art and engine handoff

Generate a fighter-specific artwork checklist before producing frames. Keep the authored masters separate and use named asset references in the runtime project where multiple clips share a file. See [ANIMATION_PIPELINE.md](ANIMATION_PIPELINE.md) and [ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md).

Put replacement art in a named visual model. Keep gameplay frame boxes in the base clips. Use the Studio configuration editor to validate, export or undo model changes. The [schema guide](SCHEMAS.md) lists the supported fields.

Keep working source art separate from the sprites the game loads. Deliver transparent right-facing PNGs with consistent pixel size, no shadows or labels baked into the silhouette, and no opponent pixels, projectiles or effect trails in character cels. Use one standing scale for every pose. An airborne or knocked-down cel keeps its intended shape.

Every frame specifies image, anchor in source pixels, and duration in integer 60 Hz ticks. The optional crop is [left,top,width,height] in an atlas. The optional offset moves a frame relative to the actor origin. A clip can loop from a zero-based loopFrom frame. The approved names for built-in states are visible in project.json. Attack clips use the same key as their move. Leaving a clip absent exposes the placeholder.

Every character has a stable id, name, display color, life, meter, push radius, movement constants, render scale, default hurtbox, animations and moves. Use world-pixel rectangles with Y down. In a right-facing move, a box ahead of the actor has positive X. The engine mirrors it automatically. Frames may override hitbox or hurtbox. Startup, active and recovery are integer ticks. The projectile object has its own speed, lifetime and collision rectangle.

A stage defines id, name, total width, screen ground Y, two ordered spawn X coordinates and palette. Optional layers accept image, x, y, parallax and foreground. Stage decoration stays separate from combat. Add effects as transparent assets with their own origins and durations. Current runtime impact and projectile visuals are separate from character art.

For Pulseforge keep dark textured hair, navy and silver armor, blue waist cloth and cyan emitters. For Vela keep the approved dark locally accented locks, pale trousers, purple waist cloth and violet effects. Use Studio to compare anchors against the ground line and export the validated project JSON.
