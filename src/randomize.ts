import { PATTERNS } from './patterns'
import type { PresetData } from './presets'
import { state, type Layer } from './state'
import type { Adjust, BlendMode, ParamValues, PatternId } from './types'

// Random but usable settings. Each parameter draws from a range that tends to
// look good, which is narrower than its slider. Values outside these ranges
// still work. They are just more often ugly.

type Range = [number, number]

const NICE: Record<PatternId, Record<string, Range>> = {
  terrain: { scale: [1, 4], octaves: [6, 9], gain: [0.42, 0.58], ridges: [0.3, 0.9], valleys: [1, 2.2], erosion: [0.2, 0.8], carve: [0.3, 0.8], motion: [0, 0], speed: [1, 1] },
  noise: { scale: [2, 10], octaves: [4, 8], gain: [0.4, 0.6], motion: [0, 0], speed: [1, 1] },
  cells: { cells: [4, 24], jitter: [0.6, 1], edge: [0.03, 0.25], motion: [0, 0], mcount: [1, 1], variety: [1, 1], drift: [0, 0], speed: [1, 1] },
  waves: { fx: [0, 16], fy: [0, 16], travel: [0, 0] },
  bricks: { cols: [1, 6], rows: [2, 16], offset: [0, 1], mortar: [0.01, 0.08], bevel: [0.03, 0.3], vary: [0, 0.5] },
  wood: { rings: [6, 24], wobble: [0.2, 0.7], sharp: [0.1, 0.7], knots: [0, 0.4], grain: [0.2, 0.7], pores: [0, 0.6] },
  weave: { threads: [8, 40], width: [0.7, 1], arch: [0.3, 0.9], fuzz: [0.1, 0.5], vary: [0, 0.5] },
  scales: { scales: [4, 16], overlap: [0.62, 0.82], bulge: [0.3, 0.9], rim: [0, 0.6], vary: [0.1, 0.5], motion: [0, 0], mcount: [2, 2], variety: [0.2, 0.2], speed: [1, 1] },
  biomech: { detail: [1, 2], nGlass: [0, 3], nSpine: [0, 2], nVert: [0, 2], nSlots: [0, 2], nPerf: [0, 2], nAccordion: [0, 2], nComb: [1, 3], pipes: [6, 18], flesh: [0.2, 0.7], ribs: [48, 110], ribDepth: [0.4, 0.9], hoses: [1, 4], hoseSize: [0.7, 1.4], hoseVar: [0.3, 0.9], hoseWind: [0.15, 0.6], windVar: [0.3, 1], bendSmooth: [0.3, 0.8], collars: [2, 8], collarVar: [0.2, 0.8], contrast: [0.2, 0.8], holes: [0, 0.3], holeLen: [0.08, 0.25], holeWidth: [0.35, 0.75], breaks: [0, 0], breakLen: [0.1, 0.3], split: [0.2, 0.9], motion: [0, 0], mcount: [1, 1], variety: [0.7, 0.7], speed: [1, 1], crawl: [0, 0], mshare: [0.35, 0.35], beat: [0, 0], beatShare: [1, 1], beats: [2, 2], beatVariety: [0.3, 0.3] },
  circuit: { grid: [14, 40], density: [0.4, 0.9], width: [0.1, 0.24], diagonal: [0.1, 0.7], pads: [0.4, 1], chips: [0, 0.7], fill: [0, 0.8], bevel: [0.2, 0.7] },
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const chance = (p: number) => Math.random() < p
const seed = () => 1 + Math.floor(Math.random() * 9999)

function pick<T>(weighted: [T, number][]): T {
  const total = weighted.reduce((s, w) => s + w[1], 0)
  let r = Math.random() * total
  for (const [v, w] of weighted) {
    r -= w
    if (r <= 0) return v
  }
  return weighted[weighted.length - 1][0]
}

export type SliderRoll = {
  /** Only these settings change. The rest keep their values from base. */
  keys?: Set<string>
  base?: ParamValues
  /** Use the full slider range instead of the good-looking one. */
  wide?: boolean
}

export function randomParams(pattern: PatternId, roll: SliderRoll = {}): ParamValues {
  const out: ParamValues = { ...(roll.base ?? {}) }
  for (const def of PATTERNS[pattern].params) {
    if (roll.keys && !roll.keys.has(def.key)) continue
    if (def.kind === 'select') {
      out[def.key] = def.options[Math.floor(Math.random() * def.options.length)][0]
      continue
    }
    let [lo, hi] = NICE[pattern][def.key] ?? [def.min, def.max]
    // A group roll also moves settings the good-looking range keeps fixed.
    if (roll.wide || (roll.keys && lo === hi)) [lo, hi] = [def.min, def.max]
    const v = Math.round(rand(lo, hi) / def.step) * def.step
    out[def.key] = Math.min(def.max, Math.max(def.min, Number(v.toFixed(4))))
  }
  if (pattern === 'waves' && out.fx === 0 && out.fy === 0) out.fx = 1 + Math.floor(rand(0, 12))
  if (pattern === 'bricks' && chance(0.6)) out.offset = chance(0.5) ? 0.5 : 0
  return out
}

/** New slider values for one layer. Keeps its pattern, seed and blend. */
export function randomizeSliders(layer: Layer, roll: SliderRoll = {}) {
  if (layer.kind !== 'procedural') return
  layer.params[layer.pattern] = randomParams(layer.pattern, { ...roll, base: layer.params[layer.pattern] })
}

/** New warp settings for one layer. */
export function randomizeWarp(layer: Layer) {
  layer.warp = Number(rand(0, 0.6).toFixed(2))
  layer.flow = chance(0.5) ? 0 : Number(rand(0, 1).toFixed(2))
}

const randomWarp = () => (chance(0.5) ? 0 : Number(rand(0.1, 0.5).toFixed(2)))

/** New pattern values, seed and warp for one layer. Keeps its pattern and blend. */
export function randomizeLayer(layer: Layer) {
  if (layer.kind !== 'procedural') return
  layer.params[layer.pattern] = randomParams(layer.pattern)
  layer.seed = seed()
  layer.warp = randomWarp()
}

function opacityFor(mode: BlendMode): number {
  const r: Record<BlendMode, Range> = {
    detail: [0.1, 0.35],
    multiply: [0.6, 1],
    add: [0.15, 0.45],
    subtract: [0.15, 0.45],
    max: [0.4, 1],
    min: [0.4, 1],
  }
  return Number(rand(...r[mode]).toFixed(2))
}

/** A whole new stack: 1 to 3 layers, with occasional shape tweaks. */
export function randomStack(): PresetData {
  const base = pick<PatternId>([
    ['terrain', 3], ['noise', 2], ['cells', 2], ['circuit', 2], ['waves', 1], ['bricks', 1],
    ['wood', 1], ['weave', 1], ['scales', 1], ['biomech', 1],
  ])
  const layers: PresetData['layers'] = [layer(base, 'detail', 1)]

  const extra = pick<number>([[0, 4], [1, 4], [2, 2]])
  for (let i = 0; i < extra; i++) {
    const p = pick<PatternId>([['noise', 3], ['cells', 3], ['waves', 1], ['bricks', 1]])
    const mode = pick<BlendMode>([['detail', 4], ['multiply', 2], ['max', 1], ['min', 1], ['add', 1], ['subtract', 1]])
    layers.push(layer(p, mode, opacityFor(mode)))
  }

  const adjust: Partial<Adjust> = {}
  if (chance(0.3)) adjust.blur = Number(rand(0.1, 0.4).toFixed(2))
  if (chance(0.4)) adjust.gamma = Number(rand(0.75, 1.35).toFixed(2))
  if (chance(0.15)) {
    adjust.terraces = Math.round(rand(4, 14))
    adjust.terraceFlat = Number(rand(0.3, 0.7).toFixed(2))
  }
  if ((base === 'terrain' || base === 'noise') && chance(0.15)) {
    adjust.island = Number(rand(0.7, 1).toFixed(2))
    adjust.islandSize = Number(rand(0.8, 1.1).toFixed(2))
  }

  return {
    v: 1,
    layers,
    adjust,
    strength: Number((base === 'terrain' ? rand(0.12, 0.18) : base === 'circuit' ? rand(0.015, 0.03) : rand(0.04, 0.1)).toFixed(3)),
    // Keep the user's material and normal settings.
    normalDepth: state.normalDepth,
    normalY: state.normalY,
    material: { ...state.material },
  }
}

function layer(pattern: PatternId, mode: BlendMode, opacity: number): PresetData['layers'][number] {
  return {
    kind: 'procedural',
    pattern,
    params: randomParams(pattern),
    seed: seed(),
    warp: randomWarp(),
    tileImage: false,
    blend: 25,
    mode,
    opacity,
    invert: chance(0.15),
    visible: true,
  }
}
