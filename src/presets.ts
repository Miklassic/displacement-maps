import { paletteColor, type ColorSettings } from './color'
import { defaultParams } from './patterns'
import {
  defaultAdjust,
  defaultAnim,
  defaultMaterial,
  images,
  newLayer,
  state,
  type AnimState,
  type Layer,
  type LoadedImage,
  type MaterialSettings,
} from './state'
import type { Adjust, ParamValues, PatternId } from './types'

// A preset is plain JSON: layers plus the shared settings. Images are not
// stored, so an image layer comes back empty.

type PresetLayer = Omit<Layer, 'id' | 'open' | 'params' | 'flow'> & { params: ParamValues; flow?: number }

export interface PresetData {
  v: 1
  layers: PresetLayer[]
  adjust?: Partial<Adjust>
  strength?: number
  normalDepth?: number
  normalY?: 'gl' | 'dx'
  material?: Partial<MaterialSettings>
  /** Missing: keep the current colours. A palette name alone loads that palette. */
  color?: Partial<ColorSettings>
  /** Layer tracks use layer#<index> in place of layer.<id>, since ids are per session. */
  anim?: AnimState
}

export function serialize(): PresetData {
  return {
    v: 1,
    layers: state.layers.map((l) => ({
      kind: l.kind,
      pattern: l.pattern,
      params: { ...l.params[l.pattern] },
      seed: l.seed,
      warp: l.warp,
      flow: l.flow,
      tileImage: l.tileImage,
      blend: l.blend,
      mode: l.mode,
      opacity: l.opacity,
      invert: l.invert,
      visible: l.visible,
    })),
    adjust: structuredClone(state.adjust),
    strength: state.strength,
    normalDepth: state.normalDepth,
    normalY: state.normalY,
    material: { ...state.material },
    color: structuredClone(state.color),
    anim: {
      ...structuredClone(state.anim),
      tracks: Object.fromEntries(
        Object.entries(state.anim.tracks).flatMap(([path, t]) => {
          const m = /^layer\.(\d+)\.(.+)$/.exec(path)
          if (!m) return [[path, structuredClone(t)]]
          const i = state.layers.findIndex((l) => l.id === Number(m[1]))
          return i < 0 ? [] : [[`layer#${i}.${m[2]}`, structuredClone(t)]]
        }),
      ),
    },
  }
}

export function applyPreset(data: PresetData) {
  // Bitmaps stay open: the Back history may still hold them.
  images.clear()
  state.layers = data.layers.map((pl, i) => {
    const { params, ...rest } = pl
    const layer = newLayer({ ...rest, flow: rest.flow ?? 0, open: i === data.layers.length - 1 })
    layer.params[pl.pattern] = { ...defaultParams(pl.pattern), ...params }
    return layer
  })
  if (state.layers.length === 0) state.layers = [newLayer({ opacity: 1 })]
  state.adjust = { ...defaultAdjust(), ...structuredClone(data.adjust ?? {}) }
  state.material = { ...defaultMaterial(), ...data.material }
  state.strength = data.strength ?? 0.12
  state.normalDepth = data.normalDepth ?? 12
  state.normalY = data.normalY ?? 'gl'
  if (data.color) state.color = { ...paletteColor(data.color.palette ?? 'Clay'), ...structuredClone(data.color) }
  // Without saved animation, keep the timeline settings but drop the keys:
  // they belonged to the old layers.
  const keep = state.anim
  const anim: AnimState = data.anim
    ? { ...defaultAnim(), ...structuredClone(data.anim) }
    : { ...defaultAnim(), frames: keep.frames, fps: keep.fps, easing: keep.easing }
  anim.tracks = Object.fromEntries(
    Object.entries(anim.tracks).flatMap(([path, t]) => {
      const m = /^layer#(\d+)\.(.+)$/.exec(path)
      if (!m) return [[path, t]]
      const layer = state.layers[Number(m[1])]
      return layer ? [[`layer.${layer.id}.${m[2]}`, t]] : []
    }),
  )
  anim.frame = Math.min(anim.frame, anim.frames - 1)
  state.anim = anim
}

// ---------- back history ----------

// Presets and the randomizer replace the whole stack. History keeps the
// settings from before, plus each layer's image, so Back can restore both.

const history: { data: PresetData; images: (LoadedImage | undefined)[] }[] = []
const HISTORY_MAX = 30

export function pushHistory() {
  history.push({ data: serialize(), images: state.layers.map((l) => images.get(l.id)) })
  if (history.length > HISTORY_MAX) history.shift()
}

export function popHistory(): boolean {
  const entry = history.pop()
  if (!entry) return false
  applyPreset(entry.data)
  state.layers.forEach((l, i) => {
    const img = entry.images[i]
    if (img) images.set(l.id, img)
  })
  return true
}

export function historySize(): number {
  return history.length
}

// ---------- share links ----------

export function toHash(data: PresetData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return 's=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromHash(hash: string): PresetData | null {
  const m = /[#&]?s=([A-Za-z0-9_-]+)/.exec(hash)
  if (!m) return null
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
    return data?.v === 1 && Array.isArray(data.layers) ? data : null
  } catch {
    return null
  }
}

// ---------- saved presets ----------

const KEY = 'displacement-maps.presets'

export function savedPresets(): Record<string, PresetData> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function savePreset(name: string, data: PresetData) {
  const all = savedPresets()
  all[name] = data
  localStorage.setItem(KEY, JSON.stringify(all))
}

export function deletePreset(name: string) {
  const all = savedPresets()
  delete all[name]
  localStorage.setItem(KEY, JSON.stringify(all))
}

// ---------- built-in presets ----------

function L(pattern: PatternId, params: ParamValues, over: Partial<PresetLayer> = {}): PresetLayer {
  return {
    kind: 'procedural',
    pattern,
    params,
    seed: 1,
    warp: 0,
    tileImage: false,
    blend: 25,
    mode: 'detail',
    opacity: 1,
    invert: false,
    visible: true,
    ...over,
  }
}

export const BUILTIN: Record<string, PresetData> = {
  Mountains: {
    v: 1,
    color: { palette: 'Alpine' },
    layers: [L('terrain', { erosion: 0.6 }, { seed: 7 })],
    strength: 0.15,
  },
  'Eroded island': {
    v: 1,
    color: { palette: 'Island' },
    layers: [L('terrain', { scale: 2, valleys: 1.3, erosion: 0.7, carve: 0.6 }, { seed: 21 })],
    adjust: { island: 1, islandSize: 0.95 },
    strength: 0.14,
  },
  'Sand dunes': {
    v: 1,
    color: { palette: 'Desert' },
    layers: [
      L('waves', { profile: 'triangle', fx: 5, fy: 2 }, { warp: 0.55, seed: 4 }),
      L('noise', { scale: 12, octaves: 4, gain: 0.45 }, { opacity: 0.12, seed: 9 }),
    ],
    adjust: { blur: 0.3, gamma: 0.85 },
    strength: 0.06,
  },
  Cobblestone: {
    v: 1,
    color: { palette: 'Stone' },
    layers: [
      L('cells', { style: 'stones', cells: 10, jitter: 0.85, edge: 0.18 }, { seed: 12 }),
      L('noise', { scale: 8, octaves: 6, gain: 0.55 }, { opacity: 0.25, seed: 5 }),
    ],
    adjust: { blur: 0.15 },
    strength: 0.05,
    material: { aoRadius: 1.5, roughVary: 0.5 },
  },
  'Cracked mud': {
    v: 1,
    color: { palette: 'Mud' },
    layers: [
      L('noise', { scale: 5, octaves: 6, gain: 0.5 }, { seed: 3 }),
      L('cells', { style: 'edges', cells: 14, jitter: 1, edge: 0.04 }, { mode: 'multiply', warp: 0.12, seed: 8 }),
    ],
    strength: 0.04,
  },
  'Wood planks': {
    v: 1,
    color: { palette: 'Wood' },
    layers: [
      L('bricks', { cols: 1, rows: 8, offset: 0.37, mortar: 0.03, bevel: 0.08, vary: 0.15 }, { seed: 6 }),
      L('waves', { profile: 'sine', fx: 0, fy: 64 }, { warp: 0.3, opacity: 0.12, seed: 2 }),
    ],
    strength: 0.03,
    material: { roughBase: 0.7, roughVary: 0.2 },
  },
  'Hammered metal': {
    v: 1,
    color: { palette: 'Steel' },
    layers: [
      L('cells', { style: 'domes', cells: 16, jitter: 0.8 }, { invert: true, seed: 15 }),
      L('noise', { scale: 16, octaves: 3, gain: 0.5 }, { opacity: 0.06, seed: 1 }),
    ],
    adjust: { blur: 0.2 },
    strength: 0.02,
    material: { roughBase: 0.3, roughVary: -0.2, aoStrength: 0.6 },
  },
  'Circuit board': {
    v: 1,
    color: { palette: 'Circuit board' },
    layers: [L('circuit', { grid: 28, density: 0.7, chips: 0.45, fill: 0.5 }, { seed: 5 })],
    // Circuit heights are fixed per feature. Stretching would shift them off the palette steps.
    adjust: { stretch: false },
    strength: 0.02,
    material: { aoRadius: 0.8, roughBase: 0.45, roughVary: -0.3 },
  },
  'Dense microchip': {
    v: 1,
    color: { palette: 'Circuit board' },
    layers: [
      L('circuit', { grid: 56, density: 0.95, width: 0.12, diagonal: 0.25, pads: 0.5, chips: 0.25, fill: 0.7, bevel: 0.3 }, { seed: 31 }),
      L('noise', { scale: 24, octaves: 3, gain: 0.5 }, { opacity: 0.04, seed: 2 }),
    ],
    adjust: { stretch: false },
    strength: 0.012,
    material: { aoRadius: 0.5, roughBase: 0.35 },
  },
  'Tech panels': {
    v: 1,
    color: { palette: 'Sci-fi' },
    layers: [
      L('bricks', { cols: 3, rows: 4, offset: 0, mortar: 0.02, bevel: 0.05, vary: 0.25 }, { seed: 9 }),
      L('circuit', { grid: 36, density: 0.5, width: 0.14, chips: 0.2, pads: 0.6 }, { mode: 'detail', opacity: 0.35, seed: 14 }),
    ],
    strength: 0.03,
    material: { roughBase: 0.4, roughVary: 0.2 },
  },
  'Rock strata': {
    v: 1,
    color: { palette: 'Canyon' },
    layers: [L('noise', { style: 'ridged', scale: 3, octaves: 8, gain: 0.5 }, { warp: 0.35, seed: 11 })],
    adjust: { terraces: 12, terraceFlat: 0.45 },
    strength: 0.14,
  },
}
