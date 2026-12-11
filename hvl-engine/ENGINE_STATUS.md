# Engine 003 foundation status

The Studio continuation implements shared asset references, portable packages, project snapshots, seven development templates and artwork coverage reports. Human gameplay acceptance and several advanced runtime systems remain open. See [ENGINE_ACCEPTANCE.md](ENGINE_ACCEPTANCE.md).

Engine 003 adds advanced command recognition, configurable mobility and custom timed states, multi-box attack collision, cancel conditions, projectile motion, and opt-in local team tags and replacement. See [FOUNDATION.md](FOUNDATION.md) for runtime configuration and the [customization matrix](CUSTOMIZATION_MATRIX.md) for remaining work.

Engine 001 remains the default project. The [customization matrix](CUSTOMIZATION_MATRIX.md) tracks the new runtime capabilities and remaining work. The original baseline inventory follows.

## Implemented

- Two data-driven fighters, one configurable stage, gamepad bindings, two local keyboard layouts, training and local 1v1.
- Fixed clock, walking and jumping, dash, facing, landing, spacing, stage bounds, hitboxes and guard, normals in all three postures, throw, projectile special, a quarter-circle input recognizer, input buffers, basic hit-confirm cancels and damage scaling.
- Camera framing, health and meter, hit/block effects and synthesized cues, round timer, KO and restart.
- Shared Studio with direct PNG import, atlas playback, editable anchors and duration, frame reordering, onion skin, mirroring, preview speeds, stage dimensions and spawns, JSON import/export and browser persistence.
- Missing clips use an explicit development silhouette. Existing provisional art and exact missing clips are listed in the project data. Engine 001 preserves the native builds as separate artifacts.

## Open

- Full authoring panels for character bio, stats, hitbox drawing, stage image/layer editing, and effects. The data format already accepts basic stage layers, image crops, frame hitboxes and separate projectile collision.
- Scene APIs, generalized entities, animation events and blend/priority rules, AI policy, separate asset import auditing, desktop packaging and broad controller/device validation.
- Air guard, full throws and wake-up rules, meter-dependent supers, tag and assist behavior. Shared timing alone establishes no rollback or network implementation.
- Add more authored frames, particularly Vela hit, floor and rise poses. Tune collision against art, run human match tests, then tighten balance and input leniency.
