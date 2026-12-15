# Mannequin animation sheets

Motion Studio exports for the Y Bot mannequin. The 134 transparent PNG sheets contain 1172 frames.

Use [manifest.json](manifest.json) for each sheet's filename, frame count, playback rate in frames per second and loop setting. Slice 256 × 256 pixel tiles in four columns, left to right starting at the top left. Skip unused cells after the last frame. The anchor is (128, 240) measured from the top left of each tile.

![Punch sequence](punch.png)
