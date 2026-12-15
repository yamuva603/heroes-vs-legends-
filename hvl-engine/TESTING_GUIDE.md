# Testing Myths v Legends

Run the commands here from the folder containing `package.json`. No dependency installation is needed.

## Browser tests without Node on Windows

Double-click **Test.cmd**, or open the Tests URL printed by **Play.cmd**. The tests run in your browser. Wait for the counts above the list. Expand your browser's find box and search for **✗** to locate a failure. For a smaller run, append `?only=menu,b` to the tests URL.

## Node.js 22.3 or newer

```sh
node --run test
node --run build
```

The test command validates the project and art references, then runs the test files in `hvl-engine/tests`. The validator counts all stored fighters including two retired entries. Seven appear in the menu. A comparison against Engine 001 is skipped unless `HVL_BASELINE_ENGINE` holds a file URL to that version's engine module.

For a focused test, use `node --test hvl-engine/tests/menu.test.mjs`.

## Browser integration

Pass the full path to an installed Chrome or Edge executable. The suite starts its own loopback server and temporary browser profile. It exercises the menu, matches, controls, recording, replay and Studio.

```powershell
$browser = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
node hvl-engine/tests/browser.mjs $browser
```

To test the generated HTML instead, build it first, then set `HVL_OFFLINE` to its path. In PowerShell use the following in the same window.

```powershell
$env:HVL_OFFLINE = (Resolve-Path ./HVL-Play.html).Path
node hvl-engine/tests/browser.mjs $browser
Remove-Item Env:HVL_OFFLINE
```

Set `HVL_WEB_TESTS=1` to include the browser unit suite before the integration run. The launcher and browser runner serve the game locally. Stop a manual server with **Ctrl+C**.

## Manual check

1. In **Training**, select B and a dummy. Check that both portraits load and Tokyo Station appears.
2. Move with **A/D**, attack with **I/J**, then open **Esc → Move List**.
3. In **Team Training** pick two distinct teammates per side. Try **P** to tag and **L** to assist.
4. For a gameplay issue include the commit, browser version, selected mode and [recorded session](DIAGNOSTICS.md) with the report.
