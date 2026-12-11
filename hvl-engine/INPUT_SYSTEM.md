# Input system

`core/commands.mjs` recognizes normalized inputs, and `app.mjs` maps devices to them. A template charge command can use `{"buttons":["hp"],"direction":"6","charge":{"direction":"4","ticks":24},"action":"charge-strike","priority":40}`. Playback uses the original tick inputs.

Configure whole-project input with `"input":{"deadZoneX":0.28,"opposites":"neutral"}`. Enable the command debugger to see accepted and rejected commands. Browser tests use synthetic keyboard events. Physical controller testing remains open.
