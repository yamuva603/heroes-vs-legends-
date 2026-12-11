# Character creation

Choose **Studio → Development template → Create fighter from template**. The seven archetypes are playable starting points with provisional baseline artwork. For example, select flight and use the dash input while airborne to activate the template's hover. Edit identity, moves, collision and commands in **Configuration editor**, return to **Play**, then choose the new fighter. Export it with **Export portable fighter**.

Template data is generated in `core/content-tools.mjs`. The command `{"buttons":["dash"],"posture":"air","action":"hover","priority":40}` selects the flight template's mobility ability. Edit the visual model independently of that ability.
