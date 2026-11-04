# Displacement maps

A browser tool that makes displacement maps and full material sets for 3D apps. It generates seamless patterns, eroded terrain, or converts photos. There is no backend, and images stay on the machine.

## Commands

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run dev` serves the app at http://localhost:5174. `npm run build` writes a static site to `dist/`. Opening `dist/index.html` directly from disk does not work, because browsers block Web Workers on `file://` pages. Serve it with `npm run preview` or any static host.

## Presets

| Control | Effect |
| --- | --- |
| Preset list | Eight built-in starting points and your saved presets. Picking one replaces the current settings. |
| Save | Stores the current settings in this browser under the typed name. |
| Copy link | Puts the settings in the URL fragment and copies the URL. Opening the link restores them. |
| Delete | Removes the selected saved preset. |

Presets and links hold settings only. Image layers come back empty.

## Layers

The stack composites from the bottom up. Up to 6 layers.

| Source | Output |
| --- | --- |
| Terrain | Hills mixed with ridged peaks, flat valleys, and hydraulic erosion. |
| Noise | Fractal gradient noise. Smooth, ridged or billow. |
| Cells | Voronoi stones, cracks or domes. |
| Waves | Sine, triangle, sawtooth or square bands. |
| Bricks and tiles | Rows of blocks with gap, bevel and height variation. |
| Image | Luminance of a dropped, pasted or chosen image. Bright is high. |

| Blend | Result |
| --- | --- |
| Detail | Adds the layer around mid grey. Adds bumps without lifting the base. |
| Add, Subtract | Adds or removes the layer's height. |
| Multiply | Scales the base by the layer. Good for cutting cracks into a surface. |
| Max, Min | Keeps the higher or lower of the two. |

Every procedural pattern tiles. Images tile only with "Make tileable" on. A drop or paste outside a layer goes to the last layer you touched.

### Erosion

The Terrain pattern runs a droplet simulation. Each droplet flows downhill, picks up material on steep ground and drops it where it slows. Erosion sets the droplet count. Channel depth sets how fast droplets dig.

The simulation runs at 512 px for the preview and at up to 1024 px for exports. Larger exports get the 1024 px erosion scaled up onto full-resolution terrain. Individual gullies differ between preview and export, but a 1024 px export downscaled to 512 px matches the preview at a correlation of 0.999.

## Adjust and shape

| Control | Effect |
| --- | --- |
| Flatten lighting | Subtracts a blurred copy. Removes shading gradients from photos. |
| Blur | Gaussian blur. |
| Black point, White point | Clip the range before it is stretched back to 0..1. |
| Gamma | Above 1 widens high areas. Below 1 sharpens peaks. |
| Curve | Drag points to remap height. Click to add a point, double-click to remove one. |
| Terraces | Turns slopes into steps. Flatness sets how much of each step stays level. |
| Island | Fades height to zero towards the edges. |

Blur, flatten and every material radius are a percentage of the map width. The 512 px preview and a 4096 px export give the same result.

## Material

| Control | Effect |
| --- | --- |
| Relief depth | Relief height as a percentage of the map width. Drives normal, AO and curvature. |
| Normal green channel | OpenGL (Y+) for Blender, Maya and Unity. DirectX (Y−) for Unreal and 3ds Max. |
| AO radius, AO strength | How far each pixel looks for higher ground, and how dark that makes it. |
| Curvature scale, strength | Blur before measuring curvature, and its contrast. |
| Roughness, Rougher in cavities | Base roughness, and how much cavities differ from edges. Negative values make edges rougher. |

The Map view tabs show Height, Normal, AO, Curvature and Roughness. The 3D preview uses AO and roughness unless you turn that off.

## Export

| Map | Formats |
| --- | --- |
| Displacement | PNG 16-bit, PNG 8-bit, EXR 32-bit float (one channel named `Y`) |
| Normal | RGB PNG, 8 or 16-bit |
| AO, Curvature, Roughness | Grey PNG, 8 or 16-bit |
| Material set | One zip with all five maps. Height is always 16-bit. |

Sizes go from 512 to 4096 px. Procedural layers and AO split across up to 16 Web Workers. A 4096 px terrain takes about 8 s, mostly erosion.

Height values run from 0 (black) to 1 (white). Set the midlevel in the 3D app: 0.5 keeps the surface centred, 0 pushes it outward only.

## Files

| File | Role |
| --- | --- |
| `src/patterns.ts` | Periodic noise and the five patterns |
| `src/terrain.ts` | Flat valleys and hydraulic erosion |
| `src/pipeline.ts` | Layer blending, tiling, blur, levels, curve, terraces, island |
| `src/curve.ts` | Monotone curve and its editor |
| `src/normal.ts` | Sobel normals, one row at a time |
| `src/material.ts` | AO, curvature and roughness |
| `src/encode.ts`, `src/zip.ts` | PNG, OpenEXR and zip writers |
| `src/worker.ts` | Runs the heavy work off the main thread |
| `src/state.ts` | App state and defaults |
| `src/layers.ts` | Layer panel |
| `src/presets.ts` | Built-in presets, saved presets, share links |
| `src/preview3d.ts` | three.js plane, displaced on the CPU |
| `src/ui.ts` | Shared control builders |
| `src/main.ts` | Panels, image input, preview loop, export |
