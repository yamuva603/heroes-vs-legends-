# Guy arcade combat test

This build extends the detailed Guy test with original animation cels and the arcade concepts of a super jump, a launcher chase, and pushblock. It keeps the previous offline build available.

| Input | Behavior |
| --- | --- |
| Tap S, then W | Guy's standalone super jump. |
| S+Y, then W on hit | Jump-cancel the rising slash and chase the launched opponent. |
| S+Y → W → U → J → S+K | Launch, jump, hit twice and finish with a dive kick. |
| Hold away to block, then press I | Pushblock. Choose **Spar** under Dummy to practice alone. |
| NumPad 9 while blocking | Player 2 pushblock. Standard gamepad LT also maps to pushblock. |

Pushblock is optional character data under defense.pushblock. It queues through hitstop, activates once per blocked attack, and creates up to 54 world pixels of clearance over five simulation ticks. It requires active blockstun and leaves the blockstun timer intact. A standalone super jump accepts down then up within ten ticks. The existing launch chase has its own velocity and now benefits from a 21-tick jump buffer.

Two original aerial sword cels share the detailed Guy model. Their collision rectangles follow the straight and diagonal blades. The rising slash and airborne sword moves have separately rendered trails. Source sheets and individually cut PNGs are available in the art pack. More transition frames and human gameplay tuning remain open.
