# Claude handoff for HVL

Claude is a collaborating contributor on the Myths & Mayhem browser engine
(internal codename HVL). Use the same source branch and repository rules as
every other agent.

1. Read [`AGENTS.md`](AGENTS.md) first.
2. Read [`AI_CONTEXT.md`](AI_CONTEXT.md) for canonical files and architecture.
3. Follow [`CONTRIBUTING.md`](CONTRIBUTING.md) for tests, branch names, and PR
   hygiene.
4. Use [`docs/REPOSITORY_GUIDE.md`](docs/REPOSITORY_GUIDE.md) before adding or
   moving files.

The shared integration branch is `myths-v-legends-v2`. Use `HVL:`
commit prefixes and preserve existing uncommitted work after inspecting it.
Keep gameplay source in `core/`, browser wiring in `app.mjs`, project data in
`project.json`, and regression coverage in `tests/`. Do not replace the source
with an older generated HTML handoff.

Follow the [sprite standard](docs/SPRITE_STANDARD.md) for [incoming artwork](design/incoming/).
For older clones, see [branch migration](CONTRIBUTING.md#existing-clones).
