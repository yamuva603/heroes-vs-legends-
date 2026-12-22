# Ranked arena

Open **Online → Ranked arena** and select a fighter. Everyone on a league uses the same server address. Each league has its own queue, standings and player keys. The game uses a random per-server key saved in the browser. Clearing site data loses access to that profile. Only the generated player name and record appear on the board.

## Run the game and league together locally

From the repository root in PowerShell, use Node 24 with its built-in SQLite support.

```powershell
$env:HVL_RANKED_DB = Join-Path $env:LOCALAPPDATA 'hvl-league.sqlite'
$env:HVL_PORT = '8310'
node --run start
```

Open http://127.0.0.1:8310 in two browser profiles. Each player selects **Find ranked match**. Use **Standings** to see the top 50 after a match. Store the database outside the game folder. Use `:memory:` to run a temporary test league.

## Host a shared league

GitHub Pages hosts the client. Run the API separately on one Node 24 process with a persistent volume. For example, behind an HTTPS reverse proxy on the same machine, set the browser game's exact origin and an absolute writable path on that volume.

```sh
HVL_ORIGIN=https://yamuva603.github.io HVL_RANKED_DB=/data/league.sqlite PORT=8310 node --run ranked
```

Proxy POST and OPTIONS on /ranked to the process. Disable caching and request-body logging there. Set HOST=0.0.0.0 only when the hosting platform requires it. Limit requests per client at the proxy. Publish the HTTPS origin to players. They enter it once in Ranked arena. Update both game and league from the same commit. A mismatched client cannot join. Offline file origins are unsuitable for a public league.

The league pairs nearby ratings first and widens the search over time. Both players submit their own controls only. The server replays them in order with the stock roster on Tokyo Station, best of three, 99 seconds. Duplicate batches are ignored. Completed games use Elo with a starting rating of 1000 and K of 32. A player who leaves a live game or stops sending inputs for 18 seconds forfeits. Simultaneous timeouts and pregame cancellations are void. Live sessions are in memory. Ratings persist in SQLite. Stop accepting matches before maintenance.

This implementation is intended for community play. Browser identities can be replaced, and automated play or collusion is possible. There is no central account recovery, cross-server federation or paid hosting included. Run `node --run test-ranked` to exercise the authoritative simulation and persistence.
