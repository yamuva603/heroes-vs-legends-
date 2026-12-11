# Extending the simulation

Trusted JavaScript integrations can import the asset resolver and content tools. For example, call `resolveAsset(project, 'asset:atlas')` from a presentation adapter. Imported JSON only supplies asset IDs and configuration. The move hook below remains the implemented gameplay registration interface.

Use the shared Studio configuration editor for new normals, models and stages. For move logic beyond the data fields, register a trusted deterministic module with createMatch.

```js
const behaviors = {
    retreat({actor}) {
        if (actor.age === 0) actor.vx = -actor.facing * 7;
    },
};
const match = createMatch(project, {behaviors});
```

Configure a move with behavior set to retreat. The hook runs once per unfrozen fighter tick while the move is current, before position integration. It receives actor, opponent, move, tick and effective input. Treat move definitions and inputs as immutable. Unregistered behavior names fail validation. The shipped browser Studio and recorder use the built-in registry. Custom hosts need the same trusted implementation when reconstructing matches.

The fixed-tick step method consumes normalized input objects. Rendering observes the resulting state. The diagnostics module demonstrates state serialization and restoration at the application boundary. Online multiplayer and rollback are future work.
