# Heroes vs Legends

Develop native Ikemen GO v1.0.0 first; Roblox port later. Preserve existing combat mechanics and engine licenses. Native 005C/005D are prior baselines, not yet committed. Use original arcade pixel art. Pulseforge: dark hair, silver/navy armor, cyan energy, blue sash. Vela Strike: approved dark dreadlocks with purple highlights, white trousers, purple sash and violet energy. Bastion Forge unchanged.

Sprite Factory 003 is an offline HTML editor. Both fighters have 40-frame starter atlases and JSON manifests, not full KFM replacements. Keep source art separate from cleaned assets. Validate transparency, consistent scale, ground anchors, airborne offsets, and individual animation timing. Remove neighboring sprite fragments and gray background remnants. Do not bake opponents into throws or projectiles into body sprites. Preserve SFF sprite IDs, AIR collision boxes and loop markers. Map only verified poses; retain placeholders for missing poses. Pulseforge specials: Pulse Blast and Reactor Charge; Vela: Violet Crescent and Phantom Spin. Test on Windows before claiming gameplay success.

Next: import the asset handoff bundle into this repository, build batch SFF/AIR conversion, validate references, test both fighters. Do not assume the binary assets or editor are already committed. Avoid repeated full engine ZIPs; use versioned patches and backups.
