# Sprite production standard

How character frames are drawn, delivered and wired into the game, so every
fighter matches the roster and a handoff takes one trip.

**Who does what.** Codex draws character art and sprite frames. Claude
validates delivered frames, wires them into `project.json` (timing, anchors,
hitboxes, alter copies), checks them in a live fight and commits them. Claude
does not build attacks by rotating, stretching or compressing pieces of an
idle sprite; a pose that has no drawing stays on its current frame until one
is delivered.

## 1. Art rules

- Every major pose is a complete, independently illustrated 2D pixel-art frame.
- Match Vera Strike and Pulseforge's arcade rendering: crisp outlines, limited
  color ramps, deliberate pixel clusters, exaggerated silhouettes and
  consistent directional shading (light from the front-left).
- No 3D rendering, smooth gradients, blur, painterly soft edges or
  plastic-looking anatomy. Alpha should be hard: body pixels fully opaque,
  background fully transparent, with at most a thin anti-aliased outline.
- Colour use (limited ramps, deliberate clusters) is an art-review point, not
  a machine check: the roster's current frames, Vera's included, are
  downsampled art with thousands of colours, so a colour count cannot tell
  good frames from bad ones.
- Keep proportions, costume details and weapon placement identical across all
  frames of a fighter (for B: the two crossed sword tubes on his back, the
  katana drawn from the tube over his rear shoulder).
- Draw every fighter facing **right**. The game mirrors them.
- Each attack has separate **startup**, **contact** and **recovery** drawings.
  Big moves may add in-between frames.
- Visual effects (slashes, trails, beams, projectiles, sparks, auras) are
  separate files. Never draw an effect, a projectile or an opponent into a
  body frame. Throws show only the thrower.

## 2. Frame format

| | |
|---|---|
| File | PNG, transparent background, no matte, no drop shadow |
| Canvas | **440 × 340** px for new fighters (B and Ronin-7 use this) |
| Ground point | **(220, 280)**: the bottom of the feet on standing frames sits on row 280, centred near x 220 |
| Standing height | **150–170 px** from feet to top of the head (roster today: Vera 151, Reactor 156, Guy 165, B 166, Ronin-7 169) |
| Scale | The same for every frame of a fighter: a crouch is shorter because he crouches, not because he was drawn smaller |
| Margins | Nothing touches the canvas edge; leave at least 4 px clear |
| Airborne frames | Same canvas and scale; the body may sit above row 280 (jump, air attacks, launch, fall) |

Vera Strike, Guy and Pulseforge Reactor use the older 320 × 256 canvas with
the ground point at (144, 236). Frames for those fighters keep their existing
canvas; the intake page reads each fighter's canvas from its current idle frame.

### Pose references

[`design/poses/poses.html`](../design/poses/poses.html) shows what to draw for
each state of a fighter. It takes the Motion Studio mannequin motion for that
state, places it on the fighter's own canvas (ground row, standing height),
and lists the frames that play during the move's startup, contact and
recovery ticks under the file names below. Draw the fighter over these
guides; the mannequin is a reference for pose, timing and foot placement, not
art to trace into the frame or to render. One clip can serve several
fighters (a jab is a jab), and a signature move gets its own clip.
States that are not attacks get the counts in the table below: 8 loop
drawings for idle and walks, rising, peak and falling for a jump, two for
rise and roll, and one (the most telling pose) for the rest. The intake page
draws each delivered frame's guide over it (the "Pose guides" checkbox
turns this off), so a pose that drifted from its reference shows at once.

The guides come from `design/poses/joints.json`, the Studio clips' joint
positions, and `design/poses/clips.json`, which clip each fighter state
follows. Rebuild `joints.json` with
[`export-joints.py`](../design/poses/export-joints.py) in Blender after
the Studio changes a clip.

## 3. File names and delivery

Put new frames in `design/incoming/<fighter-id>/` (for B:
`design/incoming/arcane-katana-mage/`). Names use the game's state names:

| Kind | Names |
|---|---|
| Attacks and specials | `<state>-startup.png`, `<state>-contact.png`, `<state>-recovery.png`; extra in-betweens as `<state>-startup-2.png`, `<state>-contact-2.png`, … (up to 4 each) |
| Loops and other states | `<state>-1.png`, `<state>-2.png`, … (up to 12) |
| Alter form | The same names in `alter/` (`design/incoming/<fighter-id>/alter/`) |
| Effects | `effects/<name>.png`, listed in `manifest.json` (below) |

Optional `manifest.json` in the fighter's incoming folder lists any extra
files and notes, e.g. `{"effects":["violet-slash.png"],"notes":"lance beam is
a projectile"}`.

### State names

Movement and stance: `idle`, `walk`, `back-walk`, `dash`, `backdash`,
`crouch`, `jump`, `land`.
Guard: `block`, `block-low`, `block-air`.
Reactions: `hit`, `reaction-low-hit`, `reaction-launch`, `reaction-fall`,
`knockdown`, `rise`, `recovery-roll`.
Normals: `lp`, `hp`, `lk`, `hk`, `crouch-lp`, `crouch-lk`, `crouch-hp`,
`crouch-hk`, `air-lp`, `air-lk`, `air-hp`, `air-hk`.
Throws: `throw`, `reverse-throw`, `air-throw`, `reverse-air-throw`.
Specials and signature: the move ids in `project.json`. For B: `special`
(Arcane Motes), `violet-flurry`, `arcane-lance`, `crescent-iai`,
`alter-awakening`, `crimson-cataclysm`.

### Minimum frames per state

| State | Frames |
|---|---|
| `idle`, `walk`, `back-walk` | 4–8 loop frames |
| `jump` | 3: rising, peak, falling |
| Each normal, throw, special | startup + contact + recovery (3), more for big moves |
| `rise`, `recovery-roll` | 2 |
| Everything else | 1 |

## 4. What the intake checks

Open `design/intake.html?fighter=<fighter-id>` on the local server. It finds
every delivered frame by name and checks it:

| Check | Fails when |
|---|---|
| Canvas | Size differs from the fighter's canvas |
| Transparency | The background or border is opaque, or more than 12% of the body's pixels are visibly see-through (alpha under 200: soft, blurred or faded edges). Vera Strike's frames, the style reference, measure 3–9%. |
| Ground point | A standing frame's feet are more than 3 px off the ground row |
| Clipping | The body touches the canvas edge |
| Loose pixels | Small islands of pixels are cut off from the body (neighbouring-sprite fragments, stray marks) |
| Scale | The first `idle` frame is more than 10% off the fighter's current standing height, or outside 150–170 px for a new fighter |
| Alter copies | A fighter with an alter form is missing an `alter/` copy |

The page then shows the clip it would build for each state. Attack frames
take their timing from the move's frame data: the startup drawings share the
move's startup frames, the contact drawings its active frames and the
recovery drawings its recovery frames. Claude applies that plan, copies the
frames into `assets/`, re-runs the tests and checks the moves in a live
fight before committing.

## 5. Handoff checklist

1. Frames drawn to sections 1–2, named per section 3, in `design/incoming/<fighter-id>/`.
2. Alter copies in `alter/` if the fighter has an alter form.
3. Effects in `effects/` and listed in `manifest.json`.
4. Tell Claude "new frames for <fighter>". Claude runs the intake, reports any
   failed frame by name and reason, and wires in the rest.
