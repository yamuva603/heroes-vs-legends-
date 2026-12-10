# Genex / Codex handoff

Read AGENTS.md first. Native Ikemen GO v1.0.0 is the documented primary target; Roblox is a separate prototype/port. Do not silently switch engines. Ask the owner which target to resume if unclear.

## Status
The existing AGENTS.md explicitly says Native 005C/005D, Sprite Factory 003 and binary assets are not confirmed committed. README.md and default.project.json were not found during the Dec 10 audit. The complete HVL-008 ZIP was not available for inspection. No runtime tests were performed. Do not claim the repository is a runnable game until verified.

## First session
1. Inventory the local folder and compare against AGENTS.md. Obtain the owner's HVL-008 complete handoff and preserve an untouched backup.
2. Identify the latest runnable baseline, engine version, licenses, asset manifests and test commands. Keep native and Roblox work separate.
3. Record missing files and conflicting character references; use the latest owner-approved source art, not invented replacements. Existing repository instructions specify Vela's dark dreadlocks; older concepts may differ.
4. Run baseline tests before changing code. Work in small reversible commits; never overwrite source art.
5. Prioritize two playable fighters: movement, facing, jumps, attacks, hit detection, recovery, round reset, animation alignment and distinct specials. Verify in the actual engine.
6. Maintain STATUS.md, ASSETS.md and CHANGELOG.md with observed results, paths, test commands and remaining issues. Do not label untested features complete.

## Roblox recovery lead
Prior Studio export records show HVL030.ReferenceData, HVL030BReference (Core, Data, FighterArt, Stage, Viewport), HVLInput.InputController and HVLBot08VerificationOnly. Later records mention HVLEngine040A Animation/StateMachine, HVLEngine040B Movement and a proposed 040C adapter. These are recovery leads, not verified current files. Input probe logs do not prove combat works.

## Agent prompt
Audit this existing project without rebuilding it. Follow AGENTS.md and this handoff. Report the actual file inventory, missing assets and baseline test results before implementation. Preserve approved art and engine licenses. If required source files are absent, stop and request the handoff archive.
