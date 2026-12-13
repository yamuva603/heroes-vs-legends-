# HVL combat feel pass

This pass keeps the 60 Hz simulation and authored move data intact while
bringing team play closer to the readable, fast arcade presentation we are
targeting:

- The in-match speed control now offers `110% Arcade` alongside 100%, 50% and
  25%; 100% remains the deterministic default while Arcade is available when
  you want a faster MVC-style pace.
- Team matches show active fighter health, reserve health, active/dead
  indicators, and tag/assist cooldowns over the arena instead of hiding that
  information in the setup panel.
- Tag, forced replacement, assist entry and completed tag-entry transitions
  produce a short, non-gameplay-affecting callout and particle feedback.
- CPU team decisions are deterministic and use the same command path as a
  player: they tag during a neutral low-health window and call an assist after
  pressure or a confirmed recovery window. Duplicate assists remain blocked.
- Existing authored hurtboxes, attack boxes, hitstop, launch, fall and
  knockdown rules remain shared by every character. Use the collision overlay
  (`Show collision boxes`) when tuning a new pose; no character-specific
  reaction path was introduced.
- Astrid's art pass now uses a uniform body anchor, a four-cel breathing idle,
  smooth sprite sampling, a real spear release animation, three spear projectile
  cels, and a low spear sweep with a matched trail. Her movement and normal
  timings are brought into the same responsive range as the other modern
  fighters, with five verified combo routes and deterministic CPU routes.

The 110% setting is presentation-only clock scaling. It does not change frame
data, hitbox coordinates, damage, or replay determinism; recorded sessions
store the selected speed in their presentation metadata.
