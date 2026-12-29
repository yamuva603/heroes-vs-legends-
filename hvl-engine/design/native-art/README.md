# Roster body art

These are prepacked versions of the existing drawings. Each costume has a
transparent body.png and frames.json. The review includes movement, reactions,
attacks and supers. Portraits, projectiles and equipment layers remain separate.

From hvl-engine run

    node design/roster-showcase/build.mjs Native-Art.html --native-art
    node design/roster-showcase/compare.mjs Native-Art.html Native-Graphics.html
    node --test design/native-art/test.mjs design/roster-showcase/test.mjs tests/move-art.test.mjs

The first command also builds Native-Art-Moves.html. Use key 5 in the
graphics comparison to check movement. The production game is unchanged.
After changing the source drawings or clip plan, regenerate the sheets with
`node design/native-art/generate.mjs` before building and testing.

## Integration for Claude

- Use the tuned clip order from `compile({bodies:true})` in roster-showcase.
  The attack sequences in this review have one entry per tick. Other clips
  retain their original exposures. Do not index these using raw project.json
  attack frame numbers. B's alternate set is in arcane-katana-mage/alter.
- Each states entry contains [cell, left, top] triples in clip order.
  crops[cell] is [sheetX, sheetY, width, height]. Keep the registered anchor
  and set offset to [anchorX + left, anchorY + top]. Set the frame scales
  to 1. Preserve fighter scale, facing, timing, effects, hurtboxes and reach.
- Use apply.mjs for the mapping, including Astrid's wing mounts. Merge
  pack.mounts over the original wings.mounts before drawing. Keep the
  original frame identity available for any combat logic using filenames.
- Preload the sheets before a match, including both forms of B. The sheets
  can exceed 2048 pixels in height. They are packed runtime textures with
  gutters, separate from the individual PNGs used by the intake page.
- Guy's held guard follows the existing idle override. Overload and Lion
  Blade have one-pixel idle registration corrections. Keep in mind that
  source pose differences such as Vera's change of stance remain visible.
