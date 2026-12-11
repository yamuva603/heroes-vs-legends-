# Performance report

On the Windows development host with Node.js 24.24.0, `node tests/benchmark.mjs` measured 18,000 simulation steps per workload. One observed run took 78 ms overall for 1v1 with a 0.007 ms 95th percentile step and two peak projectiles. The 3v3 workload took 220 ms with a 0.019 ms 95th percentile step, two peak assists and six peak projectiles. These are headless simulation measurements with the supplied project and examples, excluding rendering.

Windows Edge 158.0.4370.61 passed browser integration against served and offline builds. The **Performance overlay** uses half-second samples and shows render FPS, scheduled steps per second, latest frame time, fighter boxes, entities, effects and loaded textures. This run did not benchmark animated background load, large art libraries, low-end hardware, or prolonged real-time rendering. CPU details were unavailable in this session.
