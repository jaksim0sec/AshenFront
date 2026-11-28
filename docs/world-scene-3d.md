# Full 3D world renderer

Default WebGL orthographic XYZ scene: terrain triangles, recessed beds, shared bank walls, reciprocal ramp vertices, solid procedural figures, objective models, world depth testing. Existing 2D UI and simulation remain. Camera rotation and tilt are independent of simulation. Pan, zoom and picking use the same projection; minimap keeps its original north-up center. Terrain chunks are cached, actors are batched dynamically. `?2d=1` restores the previous rendering path; unavailable WebGL falls back. The earlier hybrid compositor remains in the repository but is not active.

This is a genuine 3D visual prototype, not a fidelity-complete recreation of the prior detailed sprite art: terrain has procedural color/grain, characters use low-poly shapes, and old equipment, impact and death animations are not recreated. Original portrait UI remains. Rules, navigation and AI were not changed.

Nine geometry/camera/actor assertions executed in authoring. A Node test suite file is added, but full Node suite, real WebGL compilation, mobile performance, deployment, and visual quality remain unverified. Inspect `window.__ashenFlower.renderStats.depthMode`, `triangles` and `visibleChunks`.
