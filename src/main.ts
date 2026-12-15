import './style.css'
import { inject } from '@vercel/analytics'
import { PALETTES, PALETTE_GROUPS, colorLut, colorRow, paletteColor } from './color'
import { IDENTITY_CURVE, curveEditor, type CurvePoint } from './curve'
import { gradientEditor } from './gradient'
import { encodeExr, encodePng, encodePngRows } from './encode'
import { applyFrame, hasAnimation, timeOf } from './anim'
import { initAnimation, renderTimeline, setFrame, stopPlayback, togglePlay } from './animation'
import { activeLayerId, initLayers, renderLayers } from './layers'
import { normalRow, type NormalOptions } from './normal'
import { Preview3D } from './preview3d'
import { aoMargin, paddedBand, type MaterialOptions } from './material'
import {
  PREVIEW,
  images,
  layerName,
  stackTiles,
  state,
  type ExportFormat,
  type ExportMap,
  type Layer,
} from './state'
import {
  BUILTIN,
  applyPreset,
  deletePreset,
  fromHash,
  historySize,
  popHistory,
  pushHistory,
  savePreset,
  savedPresets,
  serialize,
  toHash,
  type PresetData,
} from './presets'
import { randomStack, randomizeLayer } from './randomize'
import { makeZip } from './zip'
import type { Job, JobResult, LayerSource, ProceduralSource, WorkerRequest } from './types'
import { $, checkControl, icon, rangeControl, segmented, selectControl } from './ui'

// ---------- panels ----------

/** Rebuilds every control from `state`. */
function renderPanels() {
  buildPresetControls()
  renderTimeline()
  updateAnimExport()
  renderLayers()
  buildAdjustControls()
  buildShapeControls()
  buildColorControls()
  buildMaterialControls()
  buildExportControls()
  $('strength-slot').replaceChildren(
    rangeControl({
      label: 'Height', anim: 'strength', min: 0, max: 0.5, step: 0.005, value: state.strength, reset: 0.12,
      onInput: (v) => {
        state.strength = v
        preview3d.setStrength(v)
      },
    }),
  )
  preview3d.setStrength(state.strength)
  $<HTMLInputElement>('tile2d').checked = state.tiled2d
  updateViewTabs()
}

function buildAdjustControls() {
  const a = state.adjust
  $('adjust-params').replaceChildren(
    rangeControl({
      label: 'Flatten lighting', anim: 'adjust.flatten', min: 0, max: 50, step: 0.5, value: a.flatten, reset: 0, suffix: '%',
      onInput: (v) => { a.flatten = v; requestPreview() },
    }),
    rangeControl({
      label: 'Blur', anim: 'adjust.blur', min: 0, max: 5, step: 0.05, value: a.blur, reset: 0, suffix: '%',
      onInput: (v) => { a.blur = v; requestPreview() },
    }),
    rangeControl({
      label: 'Black point', anim: 'adjust.black', min: 0, max: 1, step: 0.01, value: a.black, reset: 0,
      onInput: (v) => { a.black = v; requestPreview() },
    }),
    rangeControl({
      label: 'White point', anim: 'adjust.white', min: 0, max: 1, step: 0.01, value: a.white, reset: 1,
      onInput: (v) => { a.white = v; requestPreview() },
    }),
    rangeControl({
      label: 'Gamma', anim: 'adjust.gamma', min: 0.2, max: 5, step: 0.01, value: a.gamma, reset: 1,
      onInput: (v) => { a.gamma = v; requestPreview() },
    }),
    rangeControl({
      label: 'Contrast', anim: 'adjust.contrast', min: 0, max: 3, step: 0.01, value: a.contrast, reset: 1,
      onInput: (v) => { a.contrast = v; requestPreview() },
    }),
    checkControl('Stretch to full range', a.stretch, (v) => { a.stretch = v; requestPreview() }),
    checkControl('Invert', a.invert, (v) => { a.invert = v; requestPreview() }),
  )
}

function buildShapeControls() {
  const a = state.adjust
  const editor = curveEditor(
    () => a.curve,
    (p) => {
      a.curve = p
      requestPreview()
    },
  )
  const head = document.createElement('div')
  head.className = 'control-head'
  const label = document.createElement('span')
  label.textContent = 'Curve'
  const reset = document.createElement('button')
  reset.type = 'button'
  reset.className = 'link'
  reset.textContent = 'Reset'
  reset.addEventListener('click', () => {
    a.curve = IDENTITY_CURVE.map((p) => [...p] as CurvePoint)
    editor.redraw()
    requestPreview()
  })
  head.append(label, reset)
  const curve = document.createElement('div')
  curve.className = 'control'
  curve.append(head, editor.element)

  const flat = rangeControl({
    label: 'Terrace flatness', anim: 'adjust.terraceFlat', min: 0, max: 0.95, step: 0.01, value: a.terraceFlat, reset: 0.6,
    onInput: (v) => { a.terraceFlat = v; requestPreview() },
  })
  const size = rangeControl({
    label: 'Island size', anim: 'adjust.islandSize', min: 0.3, max: 1.4, step: 0.01, value: a.islandSize, reset: 0.9,
    onInput: (v) => { a.islandSize = v; requestPreview() },
  })
  flat.hidden = a.terraces === 0
  size.hidden = a.island === 0

  $('shape-params').replaceChildren(
    curve,
    rangeControl({
      label: 'Terraces', anim: 'adjust.terraces', min: 0, max: 32, step: 1, value: a.terraces, reset: 0,
      onInput: (v) => { a.terraces = v; flat.hidden = v === 0; requestPreview() },
    }),
    flat,
    rangeControl({
      label: 'Island', anim: 'adjust.island', min: 0, max: 1, step: 0.01, value: a.island, reset: 0,
      onInput: (v) => { a.island = v; size.hidden = v === 0; requestPreview() },
    }),
    size,
  )
  requestAnimationFrame(editor.redraw)
}

const PNG_GREY: [ExportFormat, string][] = [
  ['png8', 'PNG, 8-bit'],
  ['png16', 'PNG, 16-bit'],
]

const FORMATS: Record<ExportMap, [ExportFormat, string][]> = {
  color: [
    ['png8', 'PNG, 8-bit RGB'],
    ['png16', 'PNG, 16-bit RGB'],
  ],
  height: [
    ['png16', 'PNG, 16-bit'],
    ['png8', 'PNG, 8-bit'],
    ['exr', 'EXR, 32-bit float'],
  ],
  normal: [
    ['png8', 'PNG, 8-bit RGB'],
    ['png16', 'PNG, 16-bit RGB'],
  ],
  ao: PNG_GREY,
  curvature: PNG_GREY,
  roughness: PNG_GREY,
  set: [
    ['png8', 'PNG, 8-bit (height 16-bit)'],
    ['png16', 'PNG, 16-bit'],
  ],
}

const MAP_LABELS: [ExportMap, string][] = [
  ['height', 'Displacement (height)'],
  ['color', 'Base color'],
  ['normal', 'Normal'],
  ['ao', 'Ambient occlusion'],
  ['curvature', 'Curvature'],
  ['roughness', 'Roughness'],
  ['set', 'Material set (zip)'],
]

function buildExportControls() {
  $('export-params').replaceChildren(
    selectControl('Map', MAP_LABELS, state.exportMap, (v) => {
      state.exportMap = v as ExportMap
      buildExportControls()
    }),
    selectControl(
      'Size',
      [512, 1024, 2048, 4096].map((s) => [String(s), `${s} × ${s}`]),
      String(state.exportSize),
      (v) => { state.exportSize = Number(v) },
    ),
    selectControl('Format', FORMATS[state.exportMap], state.formats[state.exportMap], (v) => {
      state.formats[state.exportMap] = v as ExportFormat
      updateExportNote()
    }),
  )
  updateExportNote()
}

function buildColorControls() {
  const c = state.color
  const palette = selectControl('Palette', [], c.palette, (v) => {
    const keep = { cavity: c.cavity, edges: c.edges, show3d: c.show3d }
    state.color = paletteColor(v, keep)
    buildColorControls()
    colorChanged()
  })
  // Palettes in sections: Alpine, Organic, Science fiction and so on.
  {
    const sel = palette.querySelector('select')!
    for (const [title, names] of PALETTE_GROUPS) {
      const group = document.createElement('optgroup')
      group.label = title
      for (const n of names) if (n in PALETTES) group.append(new Option(n, n, false, n === c.palette))
      sel.append(group)
    }
    if (c.palette === 'Custom') sel.add(new Option('Custom', 'Custom', false, true))
    sel.value = c.palette
  }
  const markCustom = () => {
    if (state.color.palette === 'Custom') return
    state.color.palette = 'Custom'
    const sel = palette.querySelector('select')!
    sel.add(new Option('Custom', 'Custom'))
    sel.value = 'Custom'
  }
  const editor = gradientEditor({
    get: () => state.color,
    set: (stops) => {
      state.color.stops = stops
      markCustom()
      colorChanged()
    },
  })
  const head = document.createElement('div')
  head.className = 'control-head'
  const label = document.createElement('span')
  label.textContent = 'Gradient (low to high)'
  head.append(label)
  const gradient = document.createElement('div')
  gradient.className = 'control'
  gradient.append(head, editor.element)

  $('color-params').replaceChildren(
    palette,
    gradient,
    segmented('Blend between stops', [['smooth', 'Smooth'], ['steps', 'Steps']], c.mode, (v) => {
      state.color.mode = v
      markCustom()
      editor.redraw()
      colorChanged()
    }),
    rangeControl({
      label: 'Darken cavities', anim: 'color.cavity', min: 0, max: 1, step: 0.01, value: c.cavity, reset: 0.5,
      onInput: (v) => { state.color.cavity = v; colorChanged() },
    }),
    rangeControl({
      label: 'Highlight edges', anim: 'color.edges', min: 0, max: 1, step: 0.01, value: c.edges, reset: 0.2,
      onInput: (v) => { state.color.edges = v; colorChanged() },
    }),
    checkControl('Show color in 3D', c.show3d, (v) => { state.color.show3d = v; colorChanged() }),
  )
}

function buildMaterialControls() {
  const m = state.material
  const changed = () => requestPreview()
  $('material-params').replaceChildren(
    rangeControl({
      label: 'Relief depth', anim: 'normalDepth', min: 0.5, max: 50, step: 0.5, value: state.normalDepth, reset: 12, suffix: '%',
      onInput: (v) => { state.normalDepth = v; changed() },
    }),
    selectControl(
      'Normal green channel',
      [
        ['gl', 'OpenGL, Y+ (Blender, Maya, Unity)'],
        ['dx', 'DirectX, Y− (Unreal, 3ds Max)'],
      ],
      state.normalY,
      (v) => { state.normalY = v as typeof state.normalY; changed() },
    ),
    rangeControl({
      label: 'AO radius', anim: 'material.aoRadius', min: 0.5, max: 10, step: 0.1, value: m.aoRadius, reset: 3, suffix: '%',
      onInput: (v) => { m.aoRadius = v; changed() },
    }),
    rangeControl({
      label: 'AO strength', anim: 'material.aoStrength', min: 0, max: 3, step: 0.05, value: m.aoStrength, reset: 1,
      onInput: (v) => { m.aoStrength = v; changed() },
    }),
    rangeControl({
      label: 'Curvature scale', anim: 'material.curvScale', min: 0.05, max: 3, step: 0.05, value: m.curvScale, reset: 0.4, suffix: '%',
      onInput: (v) => { m.curvScale = v; changed() },
    }),
    rangeControl({
      label: 'Curvature strength', anim: 'material.curvStrength', min: 0, max: 5, step: 0.05, value: m.curvStrength, reset: 1,
      onInput: (v) => { m.curvStrength = v; changed() },
    }),
    rangeControl({
      label: 'Roughness', anim: 'material.roughBase', min: 0, max: 1, step: 0.01, value: m.roughBase, reset: 0.6,
      onInput: (v) => { m.roughBase = v; changed() },
    }),
    rangeControl({
      label: 'Rougher in cavities', anim: 'material.roughVary', min: -1, max: 1, step: 0.01, value: m.roughVary, reset: 0.3,
      onInput: (v) => { m.roughVary = v; changed() },
    }),
    checkControl('Show AO and roughness in 3D', state.material3d, (v) => { state.material3d = v; changed() }),
  )
}

function updateExportNote() {
  const height = {
    png16: '65,536 grey levels. Works as a displacement map in most 3D apps.',
    png8: '256 grey levels. Smallest file. Strong displacement can show steps.',
    exr: '32-bit float, one channel named Y, ZIP compressed. No steps, larger file.',
  }
  const notes: Record<Exclude<ExportMap, 'height'>, string> = {
    color: 'sRGB albedo from the Color gradient, with cavity and edge shading.',
    normal: 'Tangent space. Uses Relief depth and the green channel setting under Material.',
    ao: 'White is open, dark is occluded. Uses Relief depth and the AO settings.',
    curvature: 'Mid grey is flat. Bright is convex, dark is concave.',
    roughness: 'Built from curvature with the Roughness settings.',
    set: 'Base color, height, normal, AO, curvature and roughness in one zip.',
  }
  $('export-note').textContent =
    state.exportMap === 'height' ? height[state.formats.height] : notes[state.exportMap]
}

function updateViewTabs() {
  for (const btn of document.querySelectorAll<HTMLButtonElement>('#view-tabs button')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.view === state.view2d))
  }
}

function normalOptions(): NormalOptions {
  return { depth: state.normalDepth / 100, wrap: stackTiles(), flipY: state.normalY === 'dx' }
}

function materialOptions(): MaterialOptions {
  const m = state.material
  return {
    depth: state.normalDepth / 100,
    aoRadius: m.aoRadius / 100,
    aoStrength: m.aoStrength,
    curvScale: m.curvScale / 100,
    curvStrength: m.curvStrength,
    roughBase: m.roughBase,
    roughVary: m.roughVary,
    wrap: stackTiles(),
  }
}

// ---------- presets ----------

let presetChoice = ''

/** Replaces the whole stack, keeping the old one for Back. */
function replaceStack(data: PresetData) {
  pushHistory()
  applyPreset(structuredClone(data))
  renderPanels()
  requestPreview()
}

function randomize() {
  presetChoice = ''
  replaceStack(randomStack())
  const names = state.layers.map((l) => layerName(l)).reverse().join(' over ')
  setStatus(`Randomized: ${names}. Press R for another, Back to undo.`)
}

/** New settings for every pattern layer. Keeps the patterns, blends, palette and images. */
function varyLayers() {
  const procedural = state.layers.filter((l) => l.kind === 'procedural')
  if (!procedural.length) {
    setStatus('No pattern layers to vary. Image layers keep their image.')
    return
  }
  pushHistory()
  for (const l of procedural) randomizeLayer(l)
  presetChoice = ''
  renderPanels()
  requestPreview()
  setStatus(`New settings for ${procedural.map((l) => layerName(l)).join(', ')}. Press V for more, Back to undo.`)
}

function goBack() {
  if (!popHistory()) return
  presetChoice = ''
  renderPanels()
  requestPreview()
  const left = historySize()
  setStatus(left ? `Restored the previous settings. ${left} more step${left === 1 ? '' : 's'} back.` : 'Restored the first settings.')
}

function buildPresetControls() {
  const sel = document.createElement('select')
  sel.setAttribute('aria-label', 'Preset')
  sel.add(new Option('Choose a preset…', ''))
  const builtIn = document.createElement('optgroup')
  builtIn.label = 'Built-in'
  for (const name of Object.keys(BUILTIN)) builtIn.append(new Option(name, `b:${name}`))
  sel.append(builtIn)
  const saved = Object.keys(savedPresets())
  if (saved.length) {
    const mine = document.createElement('optgroup')
    mine.label = 'Saved'
    for (const name of saved) mine.append(new Option(name, `s:${name}`))
    sel.append(mine)
  }
  sel.value = presetChoice
  sel.addEventListener('change', () => {
    presetChoice = sel.value
    const name = sel.value.slice(2)
    const data = sel.value.startsWith('b:') ? BUILTIN[name] : savedPresets()[name]
    if (!data) return
    replaceStack(data)
  })

  const dice = document.createElement('button')
  dice.type = 'button'
  dice.className = 'primary-soft'
  dice.innerHTML = `${icon('dice')}<span>New layers</span>`
  dice.title = 'Replace all layers with new random ones (R)'
  dice.addEventListener('click', randomize)
  const vary = document.createElement('button')
  vary.type = 'button'
  vary.innerHTML = `${icon('shuffle')}<span>Vary</span>`
  vary.title = 'New settings for the current layers, same patterns (V)'
  vary.addEventListener('click', varyLayers)
  const back = document.createElement('button')
  back.type = 'button'
  back.textContent = 'Back'
  back.disabled = historySize() === 0
  back.title = 'Return to the settings before the last preset, randomize or vary'
  back.addEventListener('click', goBack)
  const row0 = document.createElement('div')
  row0.className = 'preset-row random-row'
  row0.append(dice, vary, back)
  $('random-params').replaceChildren(row0)

  const name = document.createElement('input')
  name.type = 'text'
  name.placeholder = 'Name'
  name.setAttribute('aria-label', 'Preset name')
  name.maxLength = 40
  const save = document.createElement('button')
  save.type = 'button'
  save.textContent = 'Save'
  const doSave = () => {
    const n = name.value.trim()
    if (!n) {
      name.focus()
      setStatus('Type a name for the preset first.')
      return
    }
    savePreset(n, serialize())
    presetChoice = `s:${n}`
    buildPresetControls()
    setStatus(`Saved preset "${n}" in this browser. Images are not included.`)
  }
  save.addEventListener('click', doSave)
  name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSave()
  })

  const link = document.createElement('button')
  link.type = 'button'
  link.textContent = 'Copy link'
  link.addEventListener('click', async () => {
    const hash = toHash(serialize())
    history.replaceState(null, '', `#${hash}`)
    try {
      await navigator.clipboard.writeText(location.href)
      setStatus('Link copied. It holds the settings, not images.')
    } catch {
      setStatus('The link is in the address bar. Copy it from there.')
    }
  })

  const del = document.createElement('button')
  del.type = 'button'
  del.textContent = 'Delete'
  del.disabled = !presetChoice.startsWith('s:')
  del.title = del.disabled ? 'Select a saved preset to delete it' : ''
  del.addEventListener('click', () => {
    const n = presetChoice.slice(2)
    deletePreset(n)
    presetChoice = ''
    buildPresetControls()
    setStatus(`Deleted preset "${n}".`)
  })

  const row1 = document.createElement('div')
  row1.className = 'preset-row'
  row1.append(name, save)
  const row2 = document.createElement('div')
  row2.className = 'preset-row'
  row2.append(link, del)
  $('preset-params').replaceChildren(sel, row1, row2)
}

// ---------- images ----------

function luminance(bitmap: ImageBitmap, size: number): Float32Array {
  const canvas = new OffscreenCanvas(size, size)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  const s = Math.min(bitmap.width, bitmap.height)
  ctx.drawImage(bitmap, (bitmap.width - s) / 2, (bitmap.height - s) / 2, s, s, 0, 0, size, size)
  const px = ctx.getImageData(0, 0, size, size).data
  const out = new Float32Array(size * size)
  for (let i = 0; i < out.length; i++) {
    out[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255
  }
  return out
}

async function loadImage(layer: Layer, file: File) {
  if (!file.type.startsWith('image/')) {
    setStatus(`${file.name} is not an image.`)
    return
  }
  try {
    const bitmap = await createImageBitmap(file)
    images.get(layer.id)?.bitmap.close()
    images.set(layer.id, { bitmap, name: file.name.replace(/\.[^.]+$/, ''), preview: luminance(bitmap, PREVIEW) })
    layer.kind = 'image'
    layer.open = true
    renderLayers()
    requestPreview()
  } catch {
    setStatus(`Could not read ${file.name}. Try a PNG, JPEG or WebP.`)
  }
}

/** Where a drop or paste outside a layer card goes. */
function dropTarget(): Layer {
  const active = state.layers.find((l) => l.id === activeLayerId)
  if (active?.kind === 'image') return active
  return state.layers.find((l) => l.kind === 'image') ?? active ?? state.layers[state.layers.length - 1]
}

function setupGlobalImageInput() {
  window.addEventListener('dragover', (e) => e.preventDefault())
  window.addEventListener('drop', (e) => {
    e.preventDefault()
    const f = e.dataTransfer?.files[0]
    if (f) loadImage(dropTarget(), f)
  })
  window.addEventListener('paste', (e) => {
    const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
    if (f) loadImage(dropTarget(), f)
  })
}

// ---------- jobs ----------

function layerSource(l: Layer, size: number): LayerSource | null {
  const blend = { mode: l.mode, opacity: l.opacity, invert: l.invert }
  if (l.kind === 'image') {
    const img = images.get(l.id)
    if (!img) return null
    const lum = size === PREVIEW ? img.preview.slice() : luminance(img.bitmap, size)
    return { kind: 'image', lum, tileable: l.tileImage, blend: l.blend / 100, ...blend }
  }
  // Flow moves the warp field round a circle once per loop.
  const a = timeOf(state.anim.frame) * Math.PI * 2
  const r = l.flow * 0.25
  return {
    kind: 'procedural',
    pattern: l.pattern,
    params: { ...l.params[l.pattern] },
    seed: l.seed,
    warp: l.warp,
    flowX: r * Math.cos(a),
    flowY: r * Math.sin(a),
    time: timeOf(state.anim.frame),
    ...blend,
  }
}

function makeJob(size: number): Job {
  const layers = state.layers
    .filter((l) => l.visible)
    .map((l) => layerSource(l, size))
    .filter((s): s is LayerSource => s !== null)
  return { size, layers, adjust: structuredClone(state.adjust) }
}

function missingImages(): boolean {
  return state.layers.some((l) => l.visible && l.kind === 'image' && !images.has(l.id))
}

function newWorker() {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
}

function send(worker: Worker, req: WorkerRequest, transfer: Transferable[] = []): Promise<JobResult> {
  return new Promise((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<JobResult>) => resolve(e.data)
    worker.onerror = (e) => reject(new Error(e.message))
    worker.postMessage(req, transfer)
  })
}

function run(worker: Worker, job: Job): Promise<JobResult> {
  const transfer: Transferable[] = []
  for (const l of job.layers) {
    if (l.kind === 'image') transfer.push(l.lum.buffer)
    else if (l.raw) transfer.push(l.raw.buffer)
  }
  return send(worker, { id: 0, kind: 'build', job }, transfer)
}

/** Renders a procedural pattern in horizontal bands, one worker per core. */
async function renderParallel(source: ProceduralSource, size: number): Promise<Float32Array> {
  const count = Math.max(1, Math.min(16, navigator.hardwareConcurrency || 4))
  const band = Math.ceil(size / count)
  const workers = Array.from({ length: count }, newWorker)
  const plain: ProceduralSource = {
    kind: 'procedural',
    pattern: source.pattern,
    params: source.params,
    seed: source.seed,
    warp: source.warp,
    flowX: source.flowX,
    flowY: source.flowY,
    time: source.time,
  }
  try {
    const parts = await Promise.all(
      workers.map((w, k) =>
        send(w, { id: k, kind: 'rows', source: plain, size, y0: k * band, y1: Math.min(size, (k + 1) * band) }),
      ),
    )
    const out = new Float32Array(size * size)
    for (const p of parts) out.set(p.height, p.id * band * size)
    return out
  } finally {
    for (const w of workers) w.terminate()
  }
}

const previewWorker = newWorker()
let busy = false
let dirty = false
let lastPreview: Float32Array | null = null
let lastMaterial: JobResult['material'] | null = null
let lastColor: Float32Array | null = null

function colorUsesMaterial() {
  const c = state.color
  return (state.view2d === 'color' || c.show3d) && (c.cavity > 0 || c.edges > 0)
}

function needMaterial() {
  return (
    state.material3d ||
    colorUsesMaterial() ||
    state.view2d === 'ao' ||
    state.view2d === 'curvature' ||
    state.view2d === 'roughness'
  )
}

/** Base colour for the preview, from the last height and material maps. */
function previewColor(h: Float32Array): Float32Array {
  const c = state.color
  const lut = colorLut(c.stops, c.mode)
  const out = new Float32Array(PREVIEW * PREVIEW * 3)
  const row = new Float32Array(PREVIEW * 3)
  for (let y = 0; y < PREVIEW; y++) {
    colorRow(h, lastMaterial?.ao ?? null, lastMaterial?.curvature ?? null, PREVIEW, y, lut, c, row)
    out.set(row, y * PREVIEW * 3)
  }
  return out
}

/** Redraws colour output without a new height render, when only colours changed. */
function colorChanged() {
  if (!lastPreview) return
  if (colorUsesMaterial() && !lastMaterial) {
    requestPreview()
    return
  }
  invalidateFrames()
  lastColor = previewColor(lastPreview)
  if (state.view2d === 'color') drawMap(lastPreview)
  preview3d.setColor(state.color.show3d ? lastColor : null, PREVIEW)
}

// ---------- frame cache ----------

// Playback keeps each rendered preview frame, packed to bytes, so the second
// loop plays at full speed. Any settings change clears it.

interface CachedFrame {
  height: Float32Array
  ao: Uint8Array | null
  curvature: Uint8Array | null
  roughness: Uint8Array | null
  color: Uint8Array
}

const CACHE_MAX = 150
const frameCache = new Map<number, CachedFrame>()
let settingsVersion = 0

// Plain loops: TypedArray.from with a mapper is about 8× slower here.
function toBytes(a: Float32Array): Uint8Array {
  const out = new Uint8Array(a.length)
  for (let i = 0; i < a.length; i++) {
    const v = a[i]
    out[i] = (v < 0 ? 0 : v > 1 ? 1 : v) * 255 + 0.5
  }
  return out
}

function toFloats(a: Uint8Array): Float32Array {
  const out = new Float32Array(a.length)
  for (let i = 0; i < a.length; i++) out[i] = a[i] / 255
  return out
}

function invalidateFrames() {
  settingsVersion++
  frameCache.clear()
  updateCacheNote()
}

function updateCacheNote() {
  const el = document.getElementById('anim-cache')
  if (!el) return
  const n = frameCache.size
  el.textContent = n && hasAnimation() ? `${n} of ${state.anim.frames} frames cached` : ''
}

function cacheFrame(frame: number) {
  if (!lastPreview || !lastColor || !hasAnimation()) return
  if (frameCache.size >= CACHE_MAX && !frameCache.has(frame)) return
  frameCache.set(frame, {
    height: lastPreview,
    ao: lastMaterial?.ao ? toBytes(lastMaterial.ao) : null,
    curvature: lastMaterial ? toBytes(lastMaterial.curvature) : null,
    roughness: lastMaterial ? toBytes(lastMaterial.roughness) : null,
    color: toBytes(lastColor),
  })
  updateCacheNote()
}

/** Shows a frame from the cache. False when it isn't cached or lacks needed maps. */
function showCached(frame: number): boolean {
  const c = frameCache.get(frame)
  if (!c || (needMaterial() && !c.curvature)) return false
  lastPreview = c.height
  lastMaterial = c.curvature
    ? { ao: c.ao ? toFloats(c.ao) : null, curvature: toFloats(c.curvature), roughness: toFloats(c.roughness!) }
    : null
  lastColor = toFloats(c.color)
  drawMap(c.height)
  preview3d.setHeight(c.height, PREVIEW)
  const m = state.material3d ? lastMaterial : null
  preview3d.setMaterial(m?.ao ?? null, m?.roughness ?? null, PREVIEW)
  preview3d.setColor(state.color.show3d ? lastColor : null, PREVIEW)
  return true
}

/** Frame changed: show it from the cache, or render it. */
function showFrame() {
  if (showCached(state.anim.frame)) return
  dirty = true
  pump()
}

async function previewMaterial(height: Float32Array) {
  const req: WorkerRequest = {
    id: 0,
    kind: 'material',
    height: height.slice(),
    size: PREVIEW,
    ao: true,
    opts: materialOptions(),
  }
  return (await send(previewWorker, req, [req.height.buffer])).material!
}

/** A setting changed: drop cached frames and render again. */
function requestPreview() {
  invalidateFrames()
  dirty = true
  pump()
}

async function pump() {
  if (busy || !dirty) return
  dirty = false
  busy = true
  const version = settingsVersion
  const frame = state.anim.frame
  try {
    const res = await run(previewWorker, makeJob(PREVIEW))
    let ms = res.ms
    lastPreview = res.height
    lastMaterial = null
    if (needMaterial()) {
      const t0 = performance.now()
      lastMaterial = await previewMaterial(res.height)
      ms += performance.now() - t0
    }
    lastColor = previewColor(res.height)
    drawMap(res.height)
    preview3d.setHeight(res.height, PREVIEW)
    const m = state.material3d ? lastMaterial : null
    preview3d.setMaterial(m?.ao ?? null, m?.roughness ?? null, PREVIEW)
    preview3d.setColor(state.color.show3d ? lastColor : null, PREVIEW)
    if (version === settingsVersion) cacheFrame(frame)
    updateAnimExport()
    if (missingImages()) setStatus('Drop an image onto the Image layer, or paste one.')
    else if (performance.now() > noticeUntil) $('status').textContent = `Preview ${PREVIEW} px · ${Math.round(ms)} ms`
  } catch (err) {
    setStatus(`Preview failed: ${(err as Error).message}`)
  } finally {
    busy = false
    if (dirty) pump()
    else for (const resolve of idleWaiters.splice(0)) resolve()
  }
}

const idleWaiters: (() => void)[] = []

/** Resolves once the preview has caught up with every request. */
function previewIdle(): Promise<void> {
  if (!busy && !dirty) return Promise.resolve()
  return new Promise((resolve) => idleWaiters.push(resolve))
}

// ---------- output ----------

const mapCanvas = $<HTMLCanvasElement>('map')
const mapCtx = mapCanvas.getContext('2d')!
const tileCanvas = new OffscreenCanvas(PREVIEW, PREVIEW)
const tileCtx = tileCanvas.getContext('2d')!

function drawMap(h: Float32Array) {
  const img = tileCtx.createImageData(PREVIEW, PREVIEW)
  const d = img.data
  if (state.view2d === 'color') {
    const rgb = lastColor ?? previewColor(h)
    for (let i = 0; i < PREVIEW * PREVIEW; i++) {
      d[i * 4] = Math.round(rgb[i * 3] * 255)
      d[i * 4 + 1] = Math.round(rgb[i * 3 + 1] * 255)
      d[i * 4 + 2] = Math.round(rgb[i * 3 + 2] * 255)
      d[i * 4 + 3] = 255
    }
  } else if (state.view2d === 'normal') {
    const row = new Float32Array(PREVIEW * 3)
    const opts = normalOptions()
    for (let y = 0; y < PREVIEW; y++) {
      normalRow(h, PREVIEW, y, opts, row)
      for (let x = 0; x < PREVIEW; x++) {
        const o = (y * PREVIEW + x) * 4
        d[o] = Math.round(row[x * 3] * 255)
        d[o + 1] = Math.round(row[x * 3 + 1] * 255)
        d[o + 2] = Math.round(row[x * 3 + 2] * 255)
        d[o + 3] = 255
      }
    }
  } else {
    const view = state.view2d
    const g = (view === 'ao' ? lastMaterial?.ao : view === 'curvature' || view === 'roughness' ? lastMaterial?.[view] : h) ?? h
    for (let i = 0; i < g.length; i++) {
      const v = Math.round(g[i] * 255)
      d[i * 4] = v
      d[i * 4 + 1] = v
      d[i * 4 + 2] = v
      d[i * 4 + 3] = 255
    }
  }
  if (!state.tiled2d) {
    mapCtx.putImageData(img, 0, 0)
    return
  }
  tileCtx.putImageData(img, 0, 0)
  const half = PREVIEW / 2
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) mapCtx.drawImage(tileCanvas, x * half, y * half, half, half)
}

/** Preview timings don't replace a message newer than this. */
let noticeUntil = 0

function setStatus(text: string) {
  noticeUntil = performance.now() + 4000
  $('status').textContent = text
}

function baseName(): string {
  const bottom = state.layers.find((l) => l.visible) ?? state.layers[0]
  return layerName(bottom).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'map'
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Builds the height map at export size. */
async function exportHeight(size: number, quiet = false): Promise<Float32Array> {
  const job = makeJob(size)
  if (!quiet) setStatus(`Rendering ${size} px…`)
  for (const l of job.layers) if (l.kind === 'procedural') l.raw = await renderParallel(l, size)
  if (
    !quiet &&
    job.layers.some((l) => l.kind === 'procedural' && l.pattern === 'terrain' && Number(l.params.erosion) > 0)
  ) {
    setStatus('Simulating erosion…')
  }
  const worker = newWorker()
  try {
    return (await run(worker, job)).height
  } finally {
    worker.terminate()
  }
}

/** AO at export size, split into row bands across workers. */
async function exportAo(height: Float32Array, size: number, opts: MaterialOptions): Promise<Float32Array> {
  const count = Math.max(1, Math.min(16, navigator.hardwareConcurrency || 4))
  const band = Math.ceil(size / count)
  const margin = aoMargin(size, opts)
  const workers = Array.from({ length: count }, newWorker)
  try {
    const parts = await Promise.all(
      workers.map((w, k) => {
        const y0 = k * band
        const y1 = Math.min(size, y0 + band)
        const strip = paddedBand(height, size, y0, y1, margin, opts.wrap)
        return send(w, { id: k, kind: 'ao', band: strip, size, margin, rows: y1 - y0, opts }, [strip.buffer])
      }),
    )
    const out = new Float32Array(size * size)
    for (const p of parts) out.set(p.height, p.id * band * size)
    return out
  } finally {
    for (const w of workers) w.terminate()
  }
}

async function exportCurvature(height: Float32Array, size: number, opts: MaterialOptions) {
  const worker = newWorker()
  try {
    const req: WorkerRequest = { id: 0, kind: 'material', height: height.slice(), size, ao: false, opts }
    return (await send(worker, req, [req.height.buffer])).material!
  } finally {
    worker.terminate()
  }
}

const bitsOf = (f: ExportFormat): 8 | 16 => (f === 'png16' ? 16 : 8)

/**
 * Builds the file for one map from a height map at export size. `quiet`
 * skips the step-by-step status messages, for animation frames.
 */
async function renderMapFile(height: Float32Array, size: number, map: ExportMap, quiet = false) {
  const fmt = state.formats[map]
  const base = baseName()
  const note = (t: string) => {
    if (!quiet) setStatus(t)
  }
  {
    const mopts = materialOptions()
    const nopts = normalOptions()
    const col = state.color
    const colorShade = (map === 'color' || map === 'set') && (col.cavity > 0 || col.edges > 0)
    const needAo = map === 'ao' || map === 'set' || (colorShade && col.cavity > 0)
    const needCurv = map === 'curvature' || map === 'roughness' || map === 'set' || (colorShade && col.edges > 0)
    if (needAo) note('Computing ambient occlusion…')
    const ao = needAo ? await exportAo(height, size, mopts) : null
    if (needCurv) note('Computing curvature…')
    const curv = needCurv ? await exportCurvature(height, size, mopts) : null
    note('Encoding file…')

    const suffix = fmt === 'png16' ? '-16bit' : ''
    const grey = (data: Float32Array, bits: 8 | 16) => encodePng(data, size, bits)
    const normal = (bits: 8 | 16) =>
      encodePngRows(size, bits, 3, (y, out) => normalRow(height, size, y, nopts, out))
    const lut = colorLut(col.stops, col.mode)
    const color = (bits: 8 | 16) =>
      encodePngRows(size, bits, 3, (y, out) => colorRow(height, ao, curv?.curvature ?? null, size, y, lut, col, out))

    let blob: Blob
    let name: string
    switch (map) {
      case 'color':
        blob = await color(bitsOf(fmt))
        name = `${base}-basecolor-${size}${suffix}.png`
        break
      case 'height':
        blob = fmt === 'exr' ? await encodeExr(height, size) : await grey(height, bitsOf(fmt))
        name = `${base}-displacement-${size}${fmt === 'exr' ? '.exr' : `${suffix}.png`}`
        break
      case 'normal':
        blob = await normal(bitsOf(fmt))
        name = `${base}-normal-${state.normalY}-${size}${suffix}.png`
        break
      case 'ao':
        blob = await grey(ao!, bitsOf(fmt))
        name = `${base}-ao-${size}${suffix}.png`
        break
      case 'curvature':
      case 'roughness':
        blob = await grey(curv![map], bitsOf(fmt))
        name = `${base}-${map}-${size}${suffix}.png`
        break
      case 'set': {
        const bits = bitsOf(fmt)
        const files = [
          { name: `${base}_basecolor.png`, blob: await color(bits) },
          { name: `${base}_height.png`, blob: await grey(height, 16) },
          { name: `${base}_normal_${state.normalY}.png`, blob: await normal(bits) },
          { name: `${base}_ao.png`, blob: await grey(ao!, bits) },
          { name: `${base}_curvature.png`, blob: await grey(curv!.curvature, bits) },
          { name: `${base}_roughness.png`, blob: await grey(curv!.roughness, bits) },
        ]
        blob = await makeZip(files)
        name = `${base}-material-${size}.zip`
        break
      }
    }
    return { blob, name }
  }
}

async function exportMap() {
  const button = $<HTMLButtonElement>('export')
  if (missingImages()) {
    setStatus('An Image layer has no image. Add one or hide the layer.')
    return
  }
  const size = state.exportSize
  button.disabled = true
  button.textContent = 'Exporting…'
  try {
    const t0 = performance.now()
    const height = await exportHeight(size)
    const { blob, name } = await renderMapFile(height, size, state.exportMap)
    download(blob, name)
    const mb = (blob.size / 1024 / 1024).toFixed(1)
    setStatus(`Saved ${name} · ${mb} MB · ${((performance.now() - t0) / 1000).toFixed(1)} s`)
  } catch (err) {
    setStatus(`Export failed: ${(err as Error).message}`)
  } finally {
    button.disabled = false
    button.textContent = 'Download'
  }
}

function updateAnimExport() {
  const b = document.getElementById('export-anim') as HTMLButtonElement | null
  if (!b || b.dataset.running) return
  const on = hasAnimation()
  b.disabled = !on
  b.title = on
    ? `Renders ${state.anim.frames} frames at the export size into a zip`
    : 'Add keyframes, set Warp flow on a layer with Warp, or turn up a motion setting on a pattern, to animate'
}

let cancelAnimExport = false

/** Renders every frame at export size and zips them as a numbered sequence. */
async function exportAnimation() {
  const button = $<HTMLButtonElement>('export-anim')
  if (button.dataset.running) {
    cancelAnimExport = true
    return
  }
  if (missingImages()) {
    setStatus('An Image layer has no image. Add one or hide the layer.')
    return
  }
  const map = state.exportMap
  if (map === 'set') {
    setStatus('Pick one map type for an animation. Material set is for still images.')
    return
  }
  stopPlayback()
  const size = state.exportSize
  const total = state.anim.frames
  const startFrame = state.anim.frame
  const base = baseName()
  cancelAnimExport = false
  button.dataset.running = '1'
  button.textContent = 'Cancel'
  $<HTMLButtonElement>('export').disabled = true
  const files: { name: string; blob: Blob }[] = []
  const t0 = performance.now()
  try {
    for (let f = 0; f < total; f++) {
      if (cancelAnimExport) throw new Error('Cancelled.')
      state.anim.frame = f
      applyFrame(f)
      const left = f > 0 ? ((performance.now() - t0) / f) * (total - f) : 0
      setStatus(`Frame ${f + 1} of ${total}${f > 0 ? ` · about ${Math.ceil(left / 1000)} s left` : ''}`)
      const height = await exportHeight(size, true)
      const { blob, name } = await renderMapFile(height, size, map, true)
      const ext = name.slice(name.lastIndexOf('.'))
      files.push({ name: `${base}_${map}_${String(f + 1).padStart(4, '0')}${ext}`, blob })
    }
    setStatus('Packing frames…')
    const zip = await makeZip(files)
    const name = `${base}-${map}-${size}-${total}frames.zip`
    download(zip, name)
    const mb = (zip.size / 1024 / 1024).toFixed(1)
    setStatus(`Saved ${name} · ${mb} MB · ${((performance.now() - t0) / 1000).toFixed(1)} s`)
  } catch (err) {
    setStatus(`Animation export stopped: ${(err as Error).message}`)
  } finally {
    delete button.dataset.running
    button.textContent = 'Download animation'
    $<HTMLButtonElement>('export').disabled = false
    setFrame(startFrame)
  }
}

// ---------- start ----------

const preview3d = new Preview3D($('viewport'))

initAnimation($('timeline'), {
  showFrame,
  idle: previewIdle,
  setStrength: (v) => preview3d.setStrength(v),
  setStatus,
  keysChanged: () => {
    invalidateFrames()
    updateAnimExport()
  },
})

initLayers($('layers'), {
  changed: requestPreview,
  loadImage,
  remember: () => {
    pushHistory()
    buildPresetControls()
  },
})
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  const t = e.target
  if (t instanceof Element && t.closest('input, select, textarea, [contenteditable]')) return
  if (e.key === 'r' || e.key === 'R') randomize()
  if (e.key === 'v' || e.key === 'V') varyLayers()
  if (e.key === ' ' && !(t instanceof HTMLButtonElement)) {
    e.preventDefault()
    togglePlay()
  }
})
setupGlobalImageInput()
$('export').addEventListener('click', exportMap)
$('export-anim').addEventListener('click', exportAnimation)
$<HTMLInputElement>('tile2d').addEventListener('change', (e) => {
  state.tiled2d = (e.target as HTMLInputElement).checked
  if (lastPreview) drawMap(lastPreview)
})
for (const btn of document.querySelectorAll<HTMLButtonElement>('#view-tabs button')) {
  btn.addEventListener('click', () => {
    state.view2d = btn.dataset.view as typeof state.view2d
    updateViewTabs()
    if (needMaterial() && !lastMaterial) requestPreview()
    else if (lastPreview) drawMap(lastPreview)
  })
}
const shared = fromHash(location.hash)
if (shared) applyPreset(shared)
renderPanels()
requestPreview()
if (shared) setStatus('Loaded settings from the link.')

// Page views on the live site. Does nothing on localhost.
inject()
