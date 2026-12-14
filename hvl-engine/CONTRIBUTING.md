# Contributing to Myths v Legends

This repository contains the browser-based Myths & Mayhem fighting engine.
`HVL` is the internal codename. Keep changes small, reversible, and compatible
with the current playable build.

## Start here

1. Read [`AGENTS.md`](AGENTS.md) for repository-level constraints.
2. Read [`AI_CONTEXT.md`](AI_CONTEXT.md) for the architecture and source of
   truth.
3. Read [`docs/REPOSITORY_GUIDE.md`](docs/REPOSITORY_GUIDE.md) before choosing
   files to edit.
4. Run the validation commands below before opening a pull request.

## Existing clones

The shared branch and pull request base is `myths-v-legends-v2`. New downloads
already use it. If `git branch --show-current` still prints
`hvl-engine-004-team-combat`, save any edits and run the following from that checkout.

```sh
git branch -m myths-v-legends-v2
git fetch origin refs/heads/myths-v-legends-v2:refs/remotes/origin/myths-v-legends-v2
git branch --set-upstream-to=origin/myths-v-legends-v2
git remote set-head origin -a
git pull --ff-only
```

For an older single-branch clone, run `git remote set-branches --add origin myths-v-legends-v2`
before the fetch. If a fast-forward fails, compare your local work before merging.

## Branch and commit names

Use an HVL-prefixed branch name, for example:

```text
hvl/<short-topic>
```

Use `HVL:` at the start of commits. Do not create new Astrid-only branch names;
Astrid is a fighter inside the HVL project, not a separate product.

## Change boundaries

- Preserve the fixed-tick simulation and shared project schema.
- Keep engine logic in `core/` free of DOM and browser-only dependencies.
- Put character and stage data in `project.json` or the documented templates.
- Add or update a regression test for gameplay behavior.
- Keep generated playable HTML and portable JSON packages outside the repo
  (normally under `C:\Users\isacc\Documents\Codex\outputs`).
- Do not remove an existing fighter, stage, or control without documenting the
  compatibility impact.

## Validation

From the repository root, use Node.js 22.3+ and your browser's executable path.

```sh
node --run test
node --run build
node hvl-engine/tests/browser.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
```

If the browser suite cannot run on the current machine, report the exact
command and failure instead of claiming a browser pass.

## Pull-request checklist

- [ ] The change is scoped and existing gameplay is preserved.
- [ ] Relevant tests were added or updated.
- [ ] Project validation passes as part of `node --run test`.
- [ ] Unit tests pass, with any skip explained.
- [ ] Browser checks were run or the blocker is documented.
- [ ] Docs, controls, move lists, and changelog entries are updated when
      behavior changed.
- [ ] No generated build, credential, cache, or temporary inspection files
      were added.
