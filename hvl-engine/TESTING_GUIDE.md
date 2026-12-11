# Testing guide

Run `node --test tests/*.test.mjs` from the engine folder. Set `HVL_BASELINE_ENGINE` to the Engine 001 engine's file URL to include the 900-tick baseline comparison. Run `node tests/browser.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"`. Set `HVL_OFFLINE` to the generated HTML path to test the offline package.

`tests/studio.test.mjs` tests shared asset resolution, package transfer, art requirements and replay checksums. The Studio **Export validation report** command checks content such as a new move with no matching animation. Automated checks do not replace the human playtest.
