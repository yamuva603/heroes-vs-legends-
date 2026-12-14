## HVL change summary

### What changed?

<!-- Describe the player-visible behavior and the source files involved. -->

### Scope

- [ ] Gameplay/core simulation
- [ ] Fighter or stage data/art
- [ ] UI/Studio
- [ ] Diagnostics/tooling
- [ ] Documentation only

### Verification

- [ ] `node --run test` from the repository root
- [ ] `node --run build` and open HVL-Play.html
- [ ] `node hvl-engine/tests/browser.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"` or equivalent

Test results and any skipped or unavailable checks:

### Compatibility and follow-up

- Existing fighters/stages preserved: yes / no
- Controls or schema changed: yes / no
- Known limitations or remaining work:

### Checklist

- [ ] Branch and commit use the `HVL` naming convention.
- [ ] Focused regression tests and documentation are included.
- [ ] No generated builds, credentials, caches, or temporary files are committed.
