# Guy arcade combat polish

HVL uses a flat arena. The combat focus is launches, aerial hitstun, hitstop, directional throws, knockback, guard height, and grounded recovery.

| Change | Behavior |
| --- | --- |
| Movement art | Active roster textures are requested at match setup. While a texture is decoding, the renderer holds the fighter's last ready pose. Guy uses subpixel placement with his smoothed art. |
| Air knockdown | A fighter with groundRecovery enabled stays in the falling reaction after hitstun expires. Touchdown starts grounded knockdown and emits a floor impact. |
| Grounded recovery | Ordinary attacks cannot restart grounded knockdown or rise for Guy. An explicit move may use otg to hit a downed fighter. |
| Last hitstun tick | A hit that connects before the defender could act continues the previous combo. |
| Guard and throws | S+U is a low, Toward+K is an overhead, and U is a mid. G throws forward and Away+G throws behind Guy. The defender travels through an arc and lands in knockdown. |

The P2 status line shows throw and wake-up protection, the falling reaction, and spacing when P2 is available. Quick dummy get-up shortens grounded knockdown and rise for the dummy in training. Hit with S+Y and wait to see the launch and fall. Jump and use S+Y during an airborne combo to cause a hard knockdown.

The [arcade keyboard layout](GUY_MOVE_LIST.md) is I/O/P over J/K/L. Earlier attack keys are still available.

Reverse throws now clear their landing state when the throw arc ends. Previously a second, ordinary launch could leave the dummy stuck in rise. The three standing sword cuts also cover the space near the extended hand, and Crossbow must finish recovery before firing again.

The test roster includes higher-detail movement, combat, grab and reaction sprites, as well as super jump, pushblock and a damage readout. Some moves still share cels. The latest runtime data is in project.json. The older build-guy.mjs script was used for the original provisional atlas and should not be run to rebuild the detailed Guy configuration.

From the hvl-engine folder, run node --test tests/*.test.mjs to check the combat and art paths. Run node pack-offline.mjs HVL-Guy-Combat-Polish-Play.html for the standalone build. Run node pack-guy.mjs output-directory to produce a portable character JSON and frame preview.
