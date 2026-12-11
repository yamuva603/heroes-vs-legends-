# Tokyo Station

Select **Tokyo Station** in the **Stage** menu. It works in Training, Local versus, and Team versus. The platform uses the normal flat combat floor with room at both ends for corner play. Commuters stand behind the railing, with a commuter train and Tokyo skyline behind them. The panoramic background scrolls with the fight camera. The stage plays a short crowd shout on ground impacts, tags and sustained combos after the first click enables audio.

The station is fictional. Its backdrop was produced with built-in ImageGen as a panoramic, side-view, late-1990s arcade pixel-art environment. The prompt specified an evening Tokyo commuter train, spectators behind a railing, an unobstructed flat platform and no fighters baked into the art. The full generated PNG is supplied with the stage package. The game embeds a JPEG version and the Ogg cue for offline play.

The cheer is *Hurray* by starlite, originally from PDSounds, released into the public domain by its author. [Source and license](https://commons.wikimedia.org/wiki/File:Hurray.ogg)

## Live station update

The station now draws an empty background plate, 19 separate crowd actors, and the fixed foreground rail. Five commuters loop behind the spectators. The other 14 shift between watching, clapping, and cheering. A heavy impact, a tag, or a sustained combo triggers a reaction wave that reaches the closest spectators first. Audience pose timing follows simulation ticks and stays visible when stepping through a fight. Crowd motion is presentation-only. The parked train is still part of the background art.

The new background and transparent 12-cel source sheet were generated with built-in ImageGen. The background prompt removed all people from the original station while preserving its platform, train, skyline, and rail. The sprite prompt requested four aligned poses each for a suited spectator, a spectator in an ochre coat, and a green-jacket commuter walking in profile. Run `./cut-tokyo-audience.ps1 empty-plate.png spectator-sheet.png` from the engine directory to reproduce the in-game JPEG and transparent atlas.

