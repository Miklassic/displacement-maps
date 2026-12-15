# Orogenerator

Orogenerator is a browser tool that makes displacement maps and full material sets for 3D apps. It generates seamless patterns, eroded terrain, or converts photos. There is no backend, and images stay on the machine. The live site counts page views with Vercel Analytics, which sets no cookies.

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
| Preset list | Ten built-in starting points and your saved presets. Picking one replaces the current settings. |
| New layers | Sits above Presets. Builds a new stack of 1 to 3 layers with random patterns, blends and occasional terraces or island falloff. Shortcut: R. |
| Vary | New settings, seed and warp for every pattern layer you have now, for example a preset you just loaded. Keeps the patterns, blends, palette and image layers. Shortcut: V. |
| Back | Returns to the settings before the last preset, New layers, Vary or layer dice. Goes back up to 30 steps and keeps images. |
| Save | Stores the current settings in this browser under the typed name. |
| Copy link | Puts the settings in the URL fragment and copies the URL. Opening the link restores them. |
| Delete | Removes the selected saved preset. |

Presets and links hold settings only. Image layers come back empty.

The randomizer draws each value from a range that tends to look good, narrower than its slider. It leaves the Material settings alone. The dice icon on a layer re-rolls that layer's pattern values, seed and warp, and keeps its pattern and blend.

Under Pattern, Randomize gives the sliders new values in the good-looking range, and Wild picks values anywhere on each slider. Both keep the seed. The dice in a group's title row re-rolls only that group; for settings the good-looking range keeps fixed, such as Flow or Heartbeat, it uses the full slider range. Back undoes each roll.

## Layers

The stack composites from the bottom up. Up to 6 layers.

| Source | Output |
| --- | --- |
| Terrain | Hills mixed with ridged peaks, flat valleys, and hydraulic erosion. Erosion motion deepens the channels over the animation, either in a loop that fills them back or once, from the first frame to the last. |
| Noise | Fractal gradient noise. Smooth, ridged or billow. Evolve morphs the noise through the loop. |
| Cells | Voronoi stones, cracks or domes. Rise and fall moves each cell up and down. Motion variety 0 sends a wave across the map, with Wave crests setting how many. Variety 1 gives every cell its own timing and height. Drift moves the cells in small circles. |
| Waves | Sine, triangle, sawtooth or square bands. Travel per loop slides the bands along, a whole number of waves per loop. |
| Bricks and tiles | Rows of blocks with gap, bevel and height variation. |
| Circuit | Printed circuit board: traces with 45° and 90° bends, pads, vias, chips with legs, copper fill. |
| Wood grain | Wood surface for boards and furniture. Cut: Flat sawn shows long nested arches, Plain shows wavy rings, Quarter sawn shows tight straight rings with ray flecks. Ring sharpness sets how thin the hard latewood lines are. Knots, Grain and Pores add detail. |
| Weave | Threads going over and under in a plain, twill or basket weave, with fibres and uneven threads. |
| Scales | Overlapping rows of round scales, with bulge, rim and randomness. Breathing runs a wave down the rows. Motion variety adds a random lag per scale. |
| Biomech | Biomechanical relief along one direction, over a finned grille. Its settings sit in folding groups: Organic, Splits, Machine, Surface, Flow, Heartbeat and Motion. Each element has its own count: Glass tubes (smooth glass held by a thin rail on each side and thin metal collars), Spine columns (sharp-ridged vertebrae with swept-back spikes and small holes), Vertebrae (rounded blocks stacked with a dark hole in each joint and a process to one side), Slotted recesses (long windows cut into a housing, with rounded bars across deep slots, like gills), Perforated tubes (a sharp keel and rows of oval holes), Accordion tubes, Comb strips, Winding hoses and Thin conduits. Detail shrinks every part and repeats the set that many times. Size contrast makes about one column in six a thick main tube and the rest thinner. Machine to flesh sways and swells the organic parts and softens the joins; machine parts stay straight. Collars per tube and Collar variety set the collars on glass tubes: variety shifts their spacing, skips some and mixes in wider bands. Winding hoses each follow their own path and swell and narrow unevenly along it, with clamps at uneven places. Thick hoses bend in long, slow curves in proportion to their width. Bend smoothness sets how tight a bend may be, measured in hose widths, so no hose zigzags. It calms the small fast bends first and keeps the main wave. Hose size scales them all, Hose size variety makes one hose big and the rest smaller, some very thin, Winding sets how far they bend, and Winding variety gives each hose its own amount and rhythm of bending, some nearly straight, with uneven bends on top. Hoses spread out across the map instead of bunching up. Openings split an organic tube, never a machine part, into two round strands, like a Y that joins again. Each strand stays round on both sides and bows out by its own amount. Openings is 0.1 by default. Opening length and Opening width set its size. Breaks, off by default, thin a tube out like ink in water: Break length sets how long the taper is, Split into strands frays it into two or three wavy strands before the gap. Flow sends a bulge along some of the columns and hoses, like fluid. Tubes with flow sets what share of them carry it, Bulges per tube sets how many each one has. Flow variety gives each tube its own speed and bulge size, and at higher values some flow backwards. Heartbeat is a separate double beat, like a heart, that swells the tubes: Tubes with heartbeat sets what share of them beat, Beats per loop sets how often. Heartbeat runs either as a surge along each tube or through each whole tube at once. Heartbeat variety delays the beat a little per tube, sends some surges the other way and makes them uneven. Flow and Heartbeat work together. Rib crawl moves every fin, rib, vertebra and slot along the flow. |
| Image | Luminance of a dropped, pasted or chosen image. Bright is high. |

| Blend | Result |
| --- | --- |
| Detail | Adds the layer around mid grey. Adds bumps without lifting the base. |
| Add, Subtract | Adds or removes the layer's height. |
| Multiply | Scales the base by the layer. Good for cutting cracks into a surface. |
| Max, Min | Keeps the higher or lower of the two. |

Every procedural pattern tiles. Images tile only with "Make tileable" on. A drop or paste outside a layer goes to the last layer you touched.

### Circuit

The board sits on a grid of nodes, set by Grid. Chips go down first, with a pin on each node along their long sides. Traces then start from pins and from random nodes. Each trace runs straight, bends at 45° or 90°, and stops when it runs out of length or space. Traces never cross and never share a node.

| Control | Effect |
| --- | --- |
| Traces | How many traces start from random nodes. |
| Diagonals | Share of 45° bends. 0 gives right angles only. |
| Pads and vias | Chance of a round pad or a drilled via at each trace end. |
| Chips | How many chips to place. |
| Copper fill | Share of the board covered in copper pour, with a clearance gap around every feature. |

Heights from low to high: via holes, board, copper fill, traces, pads and pins, chips.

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
| Contrast | Spreads heights away from mid-grey. 1 leaves them unchanged, 0 gives flat grey. Heights past 0 or 1 clip. |
| Curve | Drag points to remap height. Click to add a point, double-click to remove one. |
| Terraces | Turns slopes into steps. Flatness sets how much of each step stays level. |
| Island | Fades height to zero towards the edges. |

Blur, flatten and every material radius are a percentage of the map width. The 512 px preview and a 4096 px export give the same result.

## Color

The Color section builds a base color (albedo) map from height.

| Control | Effect |
| --- | --- |
| Palette | 29 starting gradients in sections: Basic, Alpine (Alpine, Alpine meadow, Alpenglow, Glacier, Larch autumn, Alien highlands), Landscape, Organic (Viscera, Flesh and bone, Bone and chrome, Bile, Xeno organ, Bioluminescent), Science fiction (Sci-fi, Neon, Reactor, Hull, Plasma, Circuit board) and Materials. Editing a gradient switches it to Custom. |
| Gradient | Low heights on the left, high on the right. Click the bar to add a stop, drag a stop to move it, double-click a stop to remove it. The swatch sets the selected stop's color. |
| Smooth, Steps | Smooth blends between stops. Steps holds each color until the next stop, for hard bands like strata or circuit layers. |
| Darken cavities | Multiplies the color by AO. |
| Highlight edges | Lightens convex edges and darkens creases, from curvature. |
| Show color in 3D | Uses the color as the 3D preview's base color. |

Built-in presets load a matching palette. Saved presets and links store the full gradient. The randomizer keeps your current colors.

The Circuit pattern keeps a fixed height per feature: holes, board, copper fill, traces, pads, chips. The Circuit board palette in Steps mode colors each one. Keep "Stretch to full range" off, or the levels shift off the palette steps.

## Material

| Control | Effect |
| --- | --- |
| Relief depth | Relief height as a percentage of the map width. Drives normal, AO and curvature. |
| Normal green channel | OpenGL (Y+) for Blender, Maya and Unity. DirectX (Y−) for Unreal and 3ds Max. |
| AO radius, AO strength | How far each pixel looks for higher ground, and how dark that makes it. |
| Curvature scale, strength | Blur before measuring curvature, and its contrast. |
| Roughness, Rougher in cavities | Base roughness, and how much cavities differ from edges. Negative values make edges rougher. |

The Map view tabs show Color, Height, Normal, AO, Curvature and Roughness. The 3D preview uses AO and roughness unless you turn that off.

## Animation

Most sliders have a diamond (◆) next to the value. The timeline sits under the previews.

| Control | Effect |
| --- | --- |
| ◆ next to a slider | Adds a keyframe for that setting at the current frame, or removes the one there. Outlined: the setting is animated. Filled: a key sits on this frame. Each animated setting gets its own colour. |
| Moving an animated slider | Sets a key at the current frame. |
| Timeline | Drag to scrub. Space plays and pauses. |
| Setting rows | One row per animated setting, in its colour, under the timeline. Click a key to jump to it. Drag a key to move it to another frame. |
| Removing a key | Right-click a key. Or click it and press Delete. |
| × on a row | Removes every key of that setting. |
| ~ on a row | Wiggle: smooth random motion on top of the keys. Amount is a share of the slider range. Speed is waves per loop. New picks another random motion. One key is enough. |
| Frames, FPS | Length and playback speed. |
| Smooth, Linear | Easing between keys. |
| Clear keys | Removes every keyframe. Settings keep their values at the current frame. |
| Warp flow | On a layer with Warp above 0, moves the warp field in a circle once per loop. The pattern ripples, and the last frame leads seamlessly back into the first. |

Example melt: key Blur at 0 on frame 1, go to the last frame, set Blur to 4%.

Example breathing stones: pick Cells, set Rise and fall to 0.6 and Drift to 0.3, press Space. No keys needed.

Pattern motion (Rise and fall, Drift, Breathing, Evolve, Travel, Flow, Heartbeat, Rib crawl, looped Erosion motion) and Wiggle all run a whole number of cycles per loop, so the last frame leads straight back into the first. Erosion motion set to Once does not loop.

Playback renders each new frame, and erosion or heavy stacks can render slower than the FPS. Each rendered frame is cached, so the second loop plays at full speed. Any settings change clears the cache.

Download animation renders every frame at the export size and zips them as `name_map_0001.png` and onward. Blender, Cinema 4D and Unreal read numbered sequences as animated textures. It exports one map type at a time. The Material set is for stills. Presets, links and Back keep the keyframes.

## Export

| Map | Formats |
| --- | --- |
| Displacement | PNG 16-bit, PNG 8-bit, EXR 32-bit float (one channel named `Y`) |
| Base color | sRGB PNG, 8 or 16-bit |
| Normal | RGB PNG, 8 or 16-bit |
| AO, Curvature, Roughness | Grey PNG, 8 or 16-bit |
| Material set | One zip with all six maps. Height is always 16-bit. |

Sizes go from 512 to 4096 px. Procedural layers and AO split across up to 16 Web Workers. A 4096 px terrain takes about 8 s, mostly erosion.

Height values run from 0 (black) to 1 (white). Set the midlevel in the 3D app: 0.5 keeps the surface centred, 0 pushes it outward only.

## Files

| File | Role |
| --- | --- |
| `src/patterns.ts` | Periodic noise and the six patterns |
| `src/terrain.ts` | Flat valleys and hydraulic erosion |
| `src/circuit.ts` | Circuit board layout and rendering |
| `src/pipeline.ts` | Layer blending, tiling, blur, levels, curve, terraces, island |
| `src/curve.ts` | Monotone curve and its editor |
| `src/normal.ts` | Sobel normals, one row at a time |
| `src/color.ts`, `src/gradient.ts` | Palettes, base color, and the gradient editor |
| `src/material.ts` | AO, curvature and roughness |
| `src/encode.ts`, `src/zip.ts` | PNG, OpenEXR and zip writers |
| `src/worker.ts` | Runs the heavy work off the main thread |
| `src/state.ts` | App state and defaults |
| `src/layers.ts` | Layer panel |
| `src/presets.ts` | Built-in presets, saved presets, share links, Back history |
| `src/randomize.ts` | Random stacks and per-layer re-rolls |
| `src/anim.ts` | Keyframe tracks, setting paths, interpolation |
| `src/animation.ts` | Timeline, playback, keyframe diamonds |
| `src/preview3d.ts` | three.js plane, displaced on the CPU |
| `src/ui.ts` | Shared control builders |
| `src/main.ts` | Panels, image input, preview loop, export |
