# The arena world (v34.0)

The 3D scene in `index.html` is a self-contained night arena built entirely from
three.js primitives and canvas textures — no external assets, no image files.
Everything below is created inside `initThree()` and grouped in `T.props`.

## Layout (top view, y up, metres)

```
                 arch gate (0, 0, -10.5)  + glowing portal
        boulder ring   r 11.5 – 15.4   (14 flat-shaded rocks)
     pillar ring        r 7.2          (8 fluted columns, banners on every other)
   obelisks             r 9.8          (4, at the diagonals)
  brazier ring          r 4.2          (4 tripod braziers with fire + light + shaft)
   dais                 r 2.2 top y 0.22  (step ring r 2.7 → main r 2.2 → rim → mirror)
        human / robot stand at (0, 0.22, 0)
```

The dais top is **y = 0.22** — the human, the robot, the physics crate spawn and
the ragdoll ground plane all use that number. Keep it if you edit the dais.

## Elements

| Element | Geometry | Material | Collider (cannon-es) |
| --- | --- | --- | --- |
| ground | `CircleGeometry(46, 96)` | `pavingMat` — paving canvas map + bump, 16× repeat | `Plane` at y 0 |
| dais step | `CylinderGeometry(2.55, 2.7, 0.10, 56)` | `stoneDark` | `Cylinder` r 2.7, h 0.10 |
| dais top | `CylinderGeometry(1.95, 2.2, 0.22, 56)` | `stone` (noise bump + roughness map) | `Cylinder` r 2.2, h 0.22 |
| bronze rim | `TorusGeometry(2.0, 0.07, 14, 72)` | `bronze` (MeshPhysical, clearcoat 0.35) | — |
| wet mirror | `Reflector` disc r 1.98 at y 0.221 | custom shader, `uStrength` = `t3dRefl` | — |
| rune ring | `TorusGeometry(2.32, 0.016)` | `runeMat` additive canvas runes | — |
| contact shadow | `CircleGeometry(0.48)` decal | radial canvas, follows the human | — |
| pillars ×8 | base box + `CylinderGeometry(0.30, 0.36, h)` fluted + torus band + capital boxes | `stoneFlute` (flute canvas), `bronze`, `stoneDark` | `Cylinder` r 0.4, h+0.5 |
| banners ×4 | `PlaneGeometry(0.78, 1.7)` facing the centre | `bannerMat` (crimson crest canvas) | — |
| braziers ×4 | 3 leg boxes + `LatheGeometry` bowl + coals sphere + 2 crossed flame planes + `PointLight` + additive shaft cone | `bronze`, `coalMat` (emissive), `flameMat`, `shaftTex` | `Cylinder` r 0.42, h 1.3 |
| obelisks ×4 | `CylinderGeometry(0.16, 0.46, 3.4, 4)` + bronze cap + 4 rune bands | `stoneDark`, `bronze`, `runeMat` | `Cylinder` r 0.45, h 3.4 |
| arch gate | 2 fluted columns + `TorusGeometry(1.7, 0.26, 12, 40, π)` + portal plane | `stoneFlute`, `runeMat` | 2 × `Cylinder` r 0.42 |
| crates ×9 | `BoxGeometry` | `crateMat` / `stoneDark` | — (static scenery) |
| boulders ×14 | displaced `IcosahedronGeometry(…, 1)`, flat shaded | rock material | `Cylinder` r 0.6, h 0.8 |
| sky | `SphereGeometry(95)` BackSide, 1024×512 canvas: night gradient, 900 stars, moon glow | `MeshBasicMaterial` | — |
| moon | `SphereGeometry(3.4)` at (-34, 26, -62) + `moonLight` `DirectionalLight(0x9fc0ff)` | basic | — |
| embers | `Points` 320, additive, drift upward in `renderThree` | `emberTex` | — |
| dust | `Points` 160 near the dais, slow rotation | `emberTex` | — |
| light shafts | 4 additive `ConeGeometry(0.85, 3.4, open)` above the braziers | `shaftTex`, opacity = 0.42 × `t3dVol` | — |

Static colliders are pushed into `worldColliders` while the world is built and
turned into mass-0 `CANNON.Body`s when the physics world is created
(`index.html`, the `// static arena colliders` loop).

## Controls that shape the world

| fx key | What it does |
| --- | --- |
| `t3dOn` | show the 3D scene |
| `t3dYaw` / `t3dPitch` / `t3dDist` | orbit camera around the dais (look-at is (0, 1.15, 0)) |
| `t3dLight` | warm key light intensity |
| `t3dMoon` | cool moon light intensity (0 – 2) |
| `t3dEnv` | environment reflection strength (scales every material's `envMapIntensity`) |
| `t3dRefl` / `t3dReflRes` / `t3dWet` | wet-stone mirror strength, render-target size (256/512/1024), stone gloss |
| `t3dShadows` | 1 = shadow maps on (key light + 2 brazier point lights), 0 = off |
| `t3dFog` | `FogExp2` density (0 – 0.06) |
| `t3dVol` | volumetric light-shaft opacity (0 – 1) |
| `t3dGround` / `t3dGrid` | ground visible / debug grid (grid is off by default) |
| `t3dAnim`, `chReal`, `chRagdoll` | human character clips and ragdoll (see AGENTS.md) |

## Optional: fresnel wet-stone shader

The shipped mirror is a Reflector disc alpha-blended over the stone (`uStrength` = `t3dRefl`). A tested
alternative replaces the dais cap with an opaque fresnel + stone-texture + ripple + blur shader (stone
colour `0x8f9bb8`, RT 512²) — it reads more like wet granite but the cap stops receiving the key light
and its shadow. Notes and a patch block are in the v33 fresnel experiment report.

## Adding or editing a prop

1. Build the mesh in `initThree()` inside the `// ---- arena world (v34.0)` block and
   `props.add(mesh)` (the group is added to the scene as `T.props`).
2. Set `castShadow` / `receiveShadow` on it — shadows come from the key light (2048)
   and the two even-numbered brazier point lights (1024 each).
3. If it should block physics, push a collider spec into `worldColliders`:
   `{shape:'cyl', r, h, x, y, z}` or `{shape:'box', hx, hy, hz, x, y, z}`.
4. If it uses a canvas texture, make it with `ctex(w, h, draw)` (seeded, repeat-wrapped)
   so the world stays deterministic.
5. Keep the triangle budget modest: the scene is also rendered in software WebGL
   (headless software WebGL runs ~4–5 s per 1280×720 frame with shadows on; 2D-only ~1 s).
   Prefer shared geometry/materials, and keep shadow casters to the key light + one brazier light.
