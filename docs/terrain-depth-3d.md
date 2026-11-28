# Orthographic 3D depth preview

Open the existing game with `?3d=1`. Add `&terrainTest=1` for the existing height test controls. The original 2D renderer remains the default and fallback.

This preview preserves the game UI, terrain color atlas, sprite catalog, animation, rules and controls. It adds an actual XYZ terrain mesh (caps and connected beveled banks) and WebGL depth testing of original sprite billboards. The original orthographic camera projection remains unchanged. GPU depth is based on continuous world coordinates, not sprite screen Y or whole-wall repainting. The color layer is still the existing cached Canvas2D artwork, and soldiers are still billboards, not articulated 3D models. Selection rings and overlays stay in the original Canvas2D path. This is a hybrid 3D compositor, not a fully rotatable 3D scene.

Visible terrain only is meshed. Existing cached sprite bitmaps are batched into a temporary texture atlas. The shader uses the original projection and a camera-local depth interval. On unsupported or failed WebGL the original clipped sprite rendering is retained. No changes to simulation or navigation.

Validation: three pure geometry/interval assertions were exercised during authoring. Node suite, browser rendering, visual equivalence and real mobile frame rate still require execution. Inspect `window.__ashenFlower.renderStats.depthMode` for the active path and `depthBatches` for sprite upload count. Keep the existing default until these checks pass.
