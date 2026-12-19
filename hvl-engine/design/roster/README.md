# Playable roster artwork

Use The Lab → Training and select B against Lion Blade. B keeps the internal ID `arcane-katana-mage`. With 100 meter, press the default P1 signature key **B** on the ground to activate Crimson Alter. The red form keeps the same slot. The development study called Eclipse lives in `design/eclipse/`.

Lion Blade has a separate slot. Try heavy punch for Lion Cleave and the signature button for King's Fall. His move timings, reach and damage are provisional. Both sword fighters reuse drawings across some actions. Each has 26 distinct poses per form, including movement, reactions and sword attacks.

Vera Strike uses dedicated sheets for guard, Flying Backfist, Phantom Spin and Violet Crescent. Ronin-7 uses the Crossing Fang sheets. Both have updated portraits. Overload remains available. Volt and the retired Pulseforge and Vela Strike entries are excluded from the roster and offline pack.

## Rebuilding

From `hvl-engine/`, run `node design/roster/install.mjs` after changing the two sword fighters’ pose registration or timings. This rewrites their animation data in `project.json` and recreates Lion Blade using B's commands and the gold study. Keep any Lion Blade tuning in the installer so it survives regeneration. Vera and Ronin-7 use the definitions already in the project.

From the repository root, run `node --run test` and `node --run build`. The standalone game is `HVL-Play.html`. The packer includes the current project, the alternate form and menu portraits. The original design studies are independent previews.

See [art prompts](PROMPTS.md) for the sprite references and generation directions.
