# Myths v Legends · v2

[**Play in your browser**](https://yamuva603.github.io/heroes-vs-legends-/) · [**Download the game ZIP**](https://github.com/yamuva603/heroes-vs-legends-/archive/refs/heads/myths-v-legends-v2.zip) · [Run the tests](#run-the-tests) · [Contribute](hvl-engine/CONTRIBUTING.md) · [Sprite intake](hvl-engine/design/incoming/README.md)

A local 2D fighting game for desktop browsers. Climb the Battle Tower against the CPU, fight a friend or the CPU in the Scrap Box, or practice solo and 2v2 tags and assists in The Lab. Choose Guy, Pulseforge, Vera Strike, Astrid, Ronin-7 or B.

The current title screen says **Fractured Plains**. HVL is the engine name.

![Guy and Pulseforge in Training at Tokyo Station](hvl-engine/docs/tokyo-training.png)

## Play on Windows

1. [Download the ZIP](https://github.com/yamuva603/heroes-vs-legends-/archive/refs/heads/myths-v-legends-v2.zip) and choose **Extract All**.
2. Open the extracted folder and double-click **`Play.cmd`**. Keep the console open while playing. No Node installation is needed.
3. Choose **Training** for a first fight. Pick your fighter, pick the dummy, then select **Tokyo Station** or **Fight!**.

The launcher starts a local server on your computer. If the browser stays closed, open the **Play** address printed in the console. Press **Ctrl+C** to stop the server. Opening the source `index.html` directly skips the server and won't load the game.

## Play on macOS, Linux or Windows with Node

Use [Node.js](https://nodejs.org/) 22.3 or newer. In the folder containing `package.json`, run the command below. There are no dependencies to install.

```sh
node --run start
```

Open [the game](http://127.0.0.1:8080/) or [the browser tests](http://127.0.0.1:8080/tests/web/). To play without a server, run `node --run build` and open **HVL-Play.html** in Chrome or Edge. The file contains the game and artwork. Rebuild it after pulling changes.

## First fight

Navigate with **W/S** or the arrow keys. **Enter** confirms a selection. During a fight press **Esc** for controls, move lists and combos.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move, jump, crouch | W A S D | Arrow keys |
| Light / medium / heavy punch | U / I / O | Numpad 4 / 5 / 6 |
| Light / medium / heavy kick | H / J / K | Numpad 1 / 2 / 3 |
| Dash / throw | Left Shift / G | Numpad - / 0 |
| Special / signature | Y / B | Numpad + / decimal |
| Tag / assist in team modes | P / L | Numpad 7 / 8 |
| Pushblock | M | Numpad 9 |

Every fighter also has these (listed in **Esc → Move List** too). The small gauge at the bottom is your meter, in quarters.

| Move | How |
| --- | --- |
| Short hop / super jump | Tap jump and let go at once / down, then jump |
| Dash jump / air dash | Jump during a dash / dash in the air, either way |
| Rush Cancel | Dash as a ground attack connects. Costs 1 quarter, then 2, then 3 in the same combo |
| Special jump cancel | Jump as a close special hits, once per combo |
| Perfect Guard | Start holding away just before the hit |
| Combo Breaker | Pushblock while being hit. Costs 2 quarters; doesn't work on supers |
| Air recovery / throw escape | Jump with a direction as the stun ends / Throw as soon as you are grabbed |

Blocking too much fills the GUARD bar, and a full one leaves you wide open. It drains when the pressure stops.

In team fights:

| Move | How |
| --- | --- |
| Combo Tag | Tag as a ground attack connects. Your partner continues the combo. Costs 1 quarter |
| Forced Switch | Hold away and Tag as a ground attack connects. Drags in the opponent's partner and locks their tag. Costs 2 quarters |
| Assists | Assist to strike, toward + Assist to rush in, down + Assist to launch |
| Team Super | Assist during your super |

The dark red part of a life bar heals while that fighter rests on the bench.

In team fights:

| Move | How |
| --- | --- |
| Combo Tag | Tag as a ground attack connects. Your partner continues the combo. Costs 1 quarter |
| Forced Switch | Hold away and Tag as a ground attack connects. Drags in the opponent's partner and locks their tag. Costs 2 quarters |
| Assists | Assist to strike, toward + Assist to rush in, down + Assist to launch |
| Team Super | Assist during your super |

The dark red part of a life bar heals while that fighter rests on the bench.

Guy uses **O** for his overhead. Every fighter has medium attacks; until they get their own drawings, they reuse the heavy attack's drawings on faster timing. Specials also have fighter-specific motion inputs.

## The CPU

The CPU remembers what you did on screen during a match, such as jump-ins, projectiles, throws, blocking and how you get up, and plays around it. The results screen names the habit it noticed most. Higher levels read you better and make fewer mistakes; Easy doesn't adapt. Each fighter also has its own style, shown on the VS screen: Guy is a Trickster, Pulseforge a Gunner, Vera a Rushdown, Astrid a Skirmisher, Ronin-7 a Duelist, B a Stalker, Overload a Berserker and Lion Blade a Vanguard.

## Fight a friend online

Both players open the [browser version](https://yamuva603.github.io/heroes-vs-legends-/) and choose **Online** on the title. Pick **1 v 1** or **2 v 2** (two fighters each, with tags and assists) with the button above **Host a match**; the host can also switch it on the character select. A third setting, **2 v 2 · 4 players**, opens a room for four with a person for each fighter (see below). One picks **Host a match** and sends either the invite link (it opens the game and joins) or the five-letter room code, like `K7Q2M`; the other clicks the link or picks **Join a match** and types the code. Character select opens on both screens. After a fight, **Rematch** goes again as soon as both pick it. A ping badge in the corner shows the connection, and if it drops, both games reconnect to the same room by themselves. Up to four more friends can pick **Watch a match** with the same code to follow every fight live. The room code only helps the two browsers find each other, through free public message brokers; the fight itself runs directly between the two computers, with no game server.

**Four players:** the host sends everyone the same link or code, and friends land on alternating teams; click a spot to move or swap. When the host picks **Choose fighters**, everyone picks their own. You control the fight while your fighter is in. From the bench, **Assist** calls your fighter in to help and **Tag** brings you in (Special and Throw do the same, for controllers). With three players, the one without a teammate has both fighters. A rematch needs everyone to pick it. If a friend leaves, the rest return to the room, and the same code lets someone take the spot. If the host leaves, the room closes.

If a room code won't connect, pick **Trouble connecting? Use long codes instead** and swap the two longer codes by hand. If those never connect either, one of the networks is blocking direct links (some school and office networks do); try another network. Both players need the same version of the game, so reload the page if one of you sees a mismatch.

## Run the tests

On Windows, double-click **`Test.cmd`** to open the browser suite. With the game server already running, use the **Tests** URL in its console. The page lists results and shows the final counts at the top.

For the project validator and Node tests, run this from the repository root.

```sh
node --run test
```

See the [testing guide](hvl-engine/TESTING_GUIDE.md) for focused tests, the optional baseline comparison and automated Chrome or Edge playthroughs.

## Work on the game

Clone the default branch or use `git pull --ff-only` in an up-to-date checkout.

```sh
git clone https://github.com/yamuva603/heroes-vs-legends-.git
cd heroes-vs-legends-
node --run start
```

| Looking for | Start here |
| --- | --- |
| Source and game data | [Engine](hvl-engine/) · [Project](hvl-engine/project.json) · [Simulation](hvl-engine/core/) |
| Test reports and bug reproduction | [Tests](hvl-engine/tests/) · [Diagnostics](hvl-engine/DIAGNOSTICS.md) |
| Art and character handoff | [Sprite standard](hvl-engine/docs/SPRITE_STANDARD.md) · [B's incoming art](hvl-engine/design/incoming/arcane-katana-mage/) |
| Contributors and Claude | [Repository map](hvl-engine/docs/REPOSITORY_GUIDE.md) · [AI handoff](hvl-engine/AI_CONTEXT.md) · [Change log](hvl-engine/CHANGELOG.md) |
| Historical Native 008 notes | [Archive](archive/native008/) |

The shared branch is **`myths-v-legends-v2`**. If your existing clone still uses the former team branch, follow the [branch migration steps](hvl-engine/CONTRIBUTING.md#existing-clones).

### Pulseforge tuning

Pulseforge plays in Fast tuning: 20% faster movement and shorter normal attacks. The tuning is applied when a match starts (`hvl-engine/pulse-tuning.mjs`) and leaves Studio data intact.
