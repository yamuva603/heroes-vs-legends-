# Changelog

# Retire legacy fighter designs

- Removed the old Pulseforge and Vela Strike IDs from the live application roster, intro screen, Studio selectors and offline package.
- Existing local projects are migrated by filtering retired IDs and repairing team rosters to use current fighters. The maintained IDs are `pulseforge-reactor` and `vera-strike`.

# Arcade start screen

- Added a navigable start screen before gameplay with Versus, Practice, Team Practice and Team Versus choices.
- Added Player 1/2 fighter and teammate selectors plus stage selection; selected rosters are passed into the existing team engine without changing combat rules.
- Added Main menu and Studio navigation so the match setup remains reachable after a fight starts.

# Team practice and partner controls

- Added a **Team practice (2v2)** mode that keeps team rosters, tag entry protection, assists and reserve state active while using training health/meter, dummy behavior and no round timer.
- Added contextual MVC-style P (tag) and L (assist) partner buttons in team modes. Semicolon/F and NumPad 7/8 remain compatibility aliases; regular 1v1 P/L special and throw inputs are unchanged.
- Kept team bindings configurable: explicit project.input.keyboard entries override the contextual defaults.

# Team combat pass

- Added readable tag-in transitions with configurable entry distance and duration.
- Added tag-entry protection that lasts through the complete incoming animation.
- Cleared outgoing projectiles and assists on tag, kept reserve recovery and KO replacement deterministic, and added tag transition metadata to diagnostics.
- Reused each fighter's authored dash silhouette for tag-in until dedicated tag cels are supplied.

## Engine 004 combat refinement

- Added Bolt and Cinder with collision-driven practice poses and two playable combo lessons.
- Added lab-specific ground and aerial chains, launcher jump cancel, shorter locks and responsive steering.
- Improved input capture around Play controls and retained effects across simulation catch-up.

## Engine 003 Studio continuation

- Added asset registration, replacement, renaming, previews, audits and portable packages.
- Added named project snapshots, undo for direct Studio editing, draft property reset and seven playable development templates.
- Added artwork requirements, content warnings, replay checksums, a performance overlay and a simulation benchmark.

## Engine 003 foundation

- Added release, charge, hold, sequential and staggered chord inputs, configurable mappings and a live command debugger.
- Added data-driven mobility, custom timed states, multiple collision regions, cancel conditions, air guarding and juggle limits.
- Added optional team tags and KO replacement, projectile motion, effect styling and training tapes.
- Kept earlier published builds and replay version checks independent.

## Engine 002 extensibility milestone

- Added a directional command registry with legacy mappings and a live history display.
- Added independent visual models, directional artwork, sprite layers and configurable mobility.
- Added advancing multi-hit moves and an extension point for trusted move behavior.
- Added selectable stages, configurable camera and match rules, and a Studio configuration editor.
- Ported optional diagnostics and replay from the separate Engine 002 diagnostics branch.

See [CUSTOMIZATION_MATRIX.md](CUSTOMIZATION_MATRIX.md) for the remaining framework work.
