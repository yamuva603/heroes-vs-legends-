# Genex / Codex handoff — Native 008

Archive inspected Dec 10: HVL-008-Complete-Handoff(2).zip, 331 files, 182953321 uncompressed bytes, ZIP CRC checks passed. SHA256: 2a1c06f95978f0f4f464169ab62da00843674e4199f5dcfb67822981ba4862a7. Archive is local, not confirmed uploaded to GitHub.

Open extracted archive root in Genex. Read IMPLEMENTATION.md first, then AGENTS.md (from GitHub). Native 007 is the documented working baseline; Native 008 art is not yet integrated. Native Ikemen GO first; Roblox later. Latest art: assets/native008/pulseforge.png and assets/native008/vela-strike.png. Older references are historical. Do not substitute old designs. game/Ikemen_GO.exe is the Windows launch candidate; runtime not tested here. Preserve game/LICENSES.txt and Bastion Forge.

Pulseforge definition references kfm.cmd, kfm.cns, kfm.sff, kfm.air and kfm.snd; preserve compatibility and audit inherited placeholder mechanics. Vela has velastrike.cmd/cns/sff/air and movelist.dat. tools/sprite-factory.html and tools/factory002/index.html are present. Older cleaned atlases have 40 frames per fighter according to README; do not assume complete animation coverage.

First task: inventory and run baseline on Windows; report errors before editing. Create feature branch. Crop latest art using explicit rectangles, clean transparency, preserve anchors, use nearest neighbor, map distinct poses and audit AIR/SFF references and collision/timing. Keep effects separate. Test both directions, movement, attacks, grabs, specials, guard, KO, menus. Produce contact sheets, coverage and missing pose reports, Windows smoke test. Keep STATUS.md, ASSETS.md and CHANGELOG.md current. Never claim unrun tests passed. Do not rebuild or switch engines. Preserve original archive.

GitHub transfer: owner must extract and merge the archive locally; binary upload has not been performed. Review git status and licenses before committing. Keep the original ZIP outside the repository; avoid duplicating engine archives in version control.
