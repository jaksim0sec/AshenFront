# Full 3D world renderer

Default WebGL orthographic XYZ scene: terrain triangles, recessed beds, shared bank walls, reciprocal ramp vertices, solid procedural figures, objective models, world depth testing. Existing 2D UI and simulation remain. Camera rotation and tilt are independent of simulation. Pan, zoom and picking use the same projection; minimap keeps its original north-up center. Terrain chunks are cached, actors are batched dynamically. `?2d=1` restores the previous rendering path; unavailable WebGL falls back. The earlier hybrid compositor remains in the repository but is not active.

This is a genuine 3D visual prototype, not a fidelity-complete recreation of the prior detailed sprite art: terrain has procedural color/grain, characters use low-poly shapes, and original high-detail sprite artwork is not recreated. Original portrait UI remains. Rules, navigation and AI were not changed.

Nine geometry/camera/actor assertions executed in authoring. A Node test suite file is added, but full Node suite, real WebGL compilation, mobile performance, deployment, and visual quality remain unverified. Inspect `window.__ashenFlower.renderStats.depthMode`, `triangles` and `visibleChunks`.

## Character performance revision

Character pose meshes are generated once per team, animation frame and LOD, then reused from static GPU buffers. ANGLE instancing transfers four floats per visible character (world position and yaw); unsupported hardware uses the same cached meshes with individual draws. Terrain and objective geometry remain separate. The visible WebGL canvas sits below the transparent UI canvas, avoiding a full framebuffer copy and preserveDrawingBuffer. Mobile 3D pixel density is capped at 1.25 (desktop 1.5). Characters display a stylized equipment prop and separate idle, ready, locomotion, action, reaction and exit poses. The simulation is unchanged.

Authoring validation: seven pure pose/grouping assertions passed. The 350-unit fixture shared at most six pose groups and contained 1,400 floats (5,600 bytes) of instance data. This is a synthetic data-volume check, not a device FPS benchmark. Browser WebGL compilation, deployment, visual animation quality and mobile performance remain unverified. New diagnostic fields: poseBuilds, poseCache, instanceBytes, actorDrawCalls, instanced.
