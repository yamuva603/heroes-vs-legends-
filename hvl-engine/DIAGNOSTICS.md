# HVL Engine 003 gameplay diagnostics

New sessions include a per-tick simulation checksum. Replay verifies the checksum and full serialized state. Earlier Engine 003 sessions without checksums continue to use state comparison.

Open **Gameplay diagnostics** under the training controls. Select **Start Recording** before reproducing the issue. You can start from an existing match, including during hitstop. To annotate a problem, enter an optional note and select **Add Bug Marker**. Select **Stop Recording**, then **Export Session** to save the JSON report. Restarting the match, changing match setup, and opening Studio stop the current recording and retain its report.

Select **Import session** and **Replay Session** to reproduce an Engine 003 report. The replay starts from its saved match state and applies the recorded inputs one simulation tick at a time. The replay checks each resulting state and reports the first divergent tick. Use the existing Pause, Step and Speed controls to inspect it. **Exit Replay** returns to the live match.

Check **Capture canvas video** before recording to capture the stage canvas. When the browser finishes encoding, **Export Video** downloads a separate file. Video availability and format depend on the browser. The recording is silent and does not include the surrounding controls.

## Report fields

- The header stores the schema and engine versions, simulation rate, project data, match settings, and the starting state. Simulation snapshots include both fighters' positions, velocity, facing, current state, pending inputs, input history, combo counters, health, meter, and any projectiles.
- Each tick includes the inputs submitted by the app and, in its events, the effective inputs after training dummy substitution. Poses include zero-based animation frames, state age, attack phase and configured startup, active and recovery durations.
- Contact events hold the hitbox and hurtbox used by each collision check, eligibility, intersection, and the resolved outcome. Projectile misses are reported at expiry. Melee misses are reported when a move leaves its state before scoring contact, including interruptions. A move still in progress when recording ends remains unresolved.
- Action events include the tick an input was buffered and the number of simulation ticks before it was consumed. This measures command buffering, while keyboard, controller and display hardware delays are outside its scope. Cancel events report candidates actually evaluated by the simulation.
- Bug markers, browser errors, sampled render FPS, and first sightings of placeholder sprites are separate arrays. Sprite entries distinguish pending image loads from failed images or absent clips. Replay verifies simulation state. FPS, errors and canvas pixels are observations of the original session.

Reports stay in memory until exported. A recording is limited to 18,000 simulation ticks, or five minutes at normal speed. Imports have an 80 MB size limit. Custom sprite data saved inline in the project can increase report size. Replay uses the recorded project and expects any referenced external art to be available.

## Verification

```powershell
node --test tests/*.test.mjs
node tests/browser.mjs 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node pack-offline.mjs HVL-Engine-002-Play.html
$env:HVL_OFFLINE = 'HVL-Engine-002-Play.html'
node tests/browser.mjs 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
```
