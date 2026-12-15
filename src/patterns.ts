import { circuitFn } from './circuit'
import type { ParamValues, PatternId } from './types'

// Every pattern is periodic over the unit square, so every map tiles.
// Cell counts and frequencies are integers for that reason.

export type ParamDef =
  | { kind: 'range'; key: string; label: string; min: number; max: number; step: number; value: number; group?: string }
  | { kind: 'select'; key: string; label: string; options: [string, string][]; value: string; group?: string }

export const PATTERNS: Record<PatternId, { label: string; params: ParamDef[] }> = {
  terrain: {
    label: 'Terrain',
    params: [
      { kind: 'range', key: 'scale', label: 'Scale', min: 1, max: 8, step: 1, value: 2 },
      { kind: 'range', key: 'octaves', label: 'Detail', min: 1, max: 10, step: 1, value: 8 },
      { kind: 'range', key: 'gain', label: 'Roughness', min: 0.3, max: 0.7, step: 0.01, value: 0.5 },
      { kind: 'range', key: 'ridges', label: 'Ridges', min: 0, max: 1, step: 0.01, value: 0.65 },
      { kind: 'range', key: 'valleys', label: 'Flat valleys', min: 1, max: 3, step: 0.05, value: 1.6 },
      { kind: 'range', key: 'erosion', label: 'Erosion', min: 0, max: 1, step: 0.01, value: 0.5 },
      { kind: 'range', key: 'carve', label: 'Channel depth', min: 0.1, max: 1, step: 0.01, value: 0.5 },
      { kind: 'range', key: 'motion', label: 'Erosion motion', min: 0, max: 1, step: 0.01, value: 0 },
      { kind: 'select', key: 'mloop', label: 'Erosion motion runs', value: 'loop', options: [['loop', 'In a loop: deepens, then fills back'], ['once', 'Once: deepens to the last frame']] },
      { kind: 'range', key: 'speed', label: 'Motion speed', min: 1, max: 8, step: 1, value: 1 },
    ],
  },
  noise: {
    label: 'Noise',
    params: [
      { kind: 'select', key: 'style', label: 'Style', value: 'smooth', options: [['smooth', 'Smooth'], ['ridged', 'Ridged'], ['billow', 'Billow']] },
      { kind: 'range', key: 'scale', label: 'Scale', min: 1, max: 32, step: 1, value: 4 },
      { kind: 'range', key: 'octaves', label: 'Detail', min: 1, max: 10, step: 1, value: 6 },
      { kind: 'range', key: 'gain', label: 'Roughness', min: 0.2, max: 0.8, step: 0.01, value: 0.5 },
      { kind: 'range', key: 'motion', label: 'Evolve', min: 0, max: 1, step: 0.01, value: 0 },
      { kind: 'range', key: 'speed', label: 'Motion speed', min: 1, max: 8, step: 1, value: 1 },
    ],
  },
  cells: {
    label: 'Cells',
    params: [
      { kind: 'select', key: 'style', label: 'Style', value: 'stones', options: [['stones', 'Stones'], ['edges', 'Cracks'], ['domes', 'Domes']] },
      { kind: 'range', key: 'cells', label: 'Cells', min: 2, max: 64, step: 1, value: 8 },
      { kind: 'range', key: 'jitter', label: 'Randomness', min: 0, max: 1, step: 0.01, value: 0.9 },
      { kind: 'range', key: 'edge', label: 'Edge width', min: 0, max: 0.5, step: 0.01, value: 0.12 },
      { kind: 'range', key: 'motion', label: 'Rise and fall', min: 0, max: 1, step: 0.01, value: 0 },
      { kind: 'range', key: 'mcount', label: 'Wave crests', min: 1, max: 8, step: 1, value: 1 },
      { kind: 'range', key: 'variety', label: 'Motion variety', min: 0, max: 1, step: 0.01, value: 1 },
      { kind: 'range', key: 'drift', label: 'Drift', min: 0, max: 1, step: 0.01, value: 0 },
      { kind: 'range', key: 'speed', label: 'Motion speed', min: 1, max: 8, step: 1, value: 1 },
    ],
  },
  waves: {
    label: 'Waves',
    params: [
      { kind: 'select', key: 'profile', label: 'Profile', value: 'sine', options: [['sine', 'Sine'], ['triangle', 'Triangle'], ['saw', 'Sawtooth'], ['square', 'Square']] },
      { kind: 'range', key: 'fx', label: 'Waves across', min: 0, max: 64, step: 1, value: 8 },
      { kind: 'range', key: 'fy', label: 'Waves down', min: 0, max: 64, step: 1, value: 0 },
      { kind: 'range', key: 'travel', label: 'Travel per loop', min: -8, max: 8, step: 1, value: 0 },
    ],
  },
  bricks: {
    label: 'Bricks and tiles',
    params: [
      { kind: 'range', key: 'cols', label: 'Columns', min: 1, max: 32, step: 1, value: 4 },
      { kind: 'range', key: 'rows', label: 'Rows', min: 2, max: 64, step: 2, value: 8 },
      { kind: 'range', key: 'offset', label: 'Row offset', min: 0, max: 1, step: 0.01, value: 0.5 },
      { kind: 'range', key: 'mortar', label: 'Gap', min: 0, max: 0.3, step: 0.005, value: 0.05 },
      { kind: 'range', key: 'bevel', label: 'Bevel', min: 0, max: 0.5, step: 0.01, value: 0.15 },
      { kind: 'range', key: 'vary', label: 'Height variation', min: 0, max: 1, step: 0.01, value: 0.3 },
    ],
  },
  circuit: {
    label: 'Circuit',
    params: [
      { kind: 'range', key: 'grid', label: 'Grid', min: 8, max: 64, step: 1, value: 24 },
      { kind: 'range', key: 'density', label: 'Traces', min: 0, max: 1, step: 0.01, value: 0.6 },
      { kind: 'range', key: 'width', label: 'Trace width', min: 0.05, max: 0.4, step: 0.01, value: 0.16 },
      { kind: 'range', key: 'diagonal', label: 'Diagonals', min: 0, max: 1, step: 0.01, value: 0.4 },
      { kind: 'range', key: 'pads', label: 'Pads and vias', min: 0, max: 1, step: 0.01, value: 0.7 },
      { kind: 'range', key: 'chips', label: 'Chips', min: 0, max: 1, step: 0.01, value: 0.4 },
      { kind: 'range', key: 'fill', label: 'Copper fill', min: 0, max: 1, step: 0.01, value: 0 },
      { kind: 'range', key: 'bevel', label: 'Bevel', min: 0, max: 1, step: 0.01, value: 0.4 },
    ],
  },
  wood: {
    label: 'Wood grain',
    params: [
      { kind: 'select', key: 'figure', label: 'Cut', value: 'cathedral', options: [['cathedral', 'Flat sawn (arches)'], ['plain', 'Plain'], ['quarter', 'Quarter sawn']] },
      { kind: 'range', key: 'rings', label: 'Rings', min: 2, max: 48, step: 1, value: 20 },
      { kind: 'range', key: 'wobble', label: 'Wobble', min: 0, max: 1, step: 0.01, value: 0.4 },
      { kind: 'range', key: 'sharp', label: 'Ring sharpness', min: 0, max: 1, step: 0.01, value: 0.4 },
      { kind: 'range', key: 'knots', label: 'Knots', min: 0, max: 1, step: 0.01, value: 0.15 },
      { kind: 'range', key: 'grain', label: 'Grain', min: 0, max: 1, step: 0.01, value: 0.4 },
      { kind: 'range', key: 'pores', label: 'Pores', min: 0, max: 1, step: 0.01, value: 0.3 },
    ],
  },
  weave: {
    label: 'Weave',
    params: [
      { kind: 'select', key: 'style', label: 'Style', value: 'plain', options: [['plain', 'Plain'], ['twill', 'Twill'], ['basket', 'Basket']] },
      { kind: 'range', key: 'threads', label: 'Threads', min: 4, max: 96, step: 4, value: 16 },
      { kind: 'range', key: 'width', label: 'Thread width', min: 0.4, max: 1, step: 0.01, value: 0.85 },
      { kind: 'range', key: 'arch', label: 'Over and under', min: 0, max: 1, step: 0.01, value: 0.6 },
      { kind: 'range', key: 'fuzz', label: 'Fibres', min: 0, max: 1, step: 0.01, value: 0.3 },
      { kind: 'range', key: 'vary', label: 'Unevenness', min: 0, max: 1, step: 0.01, value: 0.3 },
    ],
  },
  scales: {
    label: 'Scales',
    params: [
      { kind: 'range', key: 'scales', label: 'Scales across', min: 2, max: 32, step: 1, value: 8 },
      { kind: 'range', key: 'overlap', label: 'Size', min: 0.55, max: 0.9, step: 0.01, value: 0.7 },
      { kind: 'range', key: 'bulge', label: 'Bulge', min: 0, max: 1, step: 0.01, value: 0.6 },
      { kind: 'range', key: 'rim', label: 'Rim', min: 0, max: 1, step: 0.01, value: 0.3 },
      { kind: 'range', key: 'vary', label: 'Randomness', min: 0, max: 1, step: 0.01, value: 0.3 },
      { kind: 'range', key: 'motion', label: 'Breathing', min: 0, max: 1, step: 0.01, value: 0 },
      { kind: 'range', key: 'mcount', label: 'Wave crests', min: 1, max: 8, step: 1, value: 2 },
      { kind: 'range', key: 'variety', label: 'Motion variety', min: 0, max: 1, step: 0.01, value: 0.2 },
      { kind: 'range', key: 'speed', label: 'Motion speed', min: 1, max: 8, step: 1, value: 1 },
    ],
  },
  biomech: {
    label: 'Biomech',
    params: [
      { kind: 'select', key: 'direction', label: 'Direction', value: 'vertical', options: [['vertical', 'Vertical'], ['horizontal', 'Horizontal']] },
      { kind: 'range', key: 'detail', label: 'Detail', min: 1, max: 5, step: 1, value: 1 },
      { kind: 'range', key: 'hoses', label: 'Winding hoses', min: 0, max: 6, step: 1, value: 3, group: 'Organic' },
      { kind: 'range', key: 'hoseSize', label: 'Hose size', min: 0.4, max: 2, step: 0.01, value: 1, group: 'Organic' },
      { kind: 'range', key: 'hoseVar', label: 'Hose size variety', min: 0, max: 1, step: 0.01, value: 0.7, group: 'Organic' },
      { kind: 'range', key: 'hoseWind', label: 'Winding', min: 0, max: 1, step: 0.01, value: 0.35, group: 'Organic' },
      { kind: 'range', key: 'windVar', label: 'Winding variety', min: 0, max: 1, step: 0.01, value: 0.6, group: 'Organic' },
      { kind: 'range', key: 'bendSmooth', label: 'Bend smoothness', min: 0, max: 1, step: 0.01, value: 0.5, group: 'Organic' },
      { kind: 'range', key: 'nAccordion', label: 'Accordion tubes', min: 0, max: 8, step: 1, value: 1, group: 'Organic' },
      { kind: 'range', key: 'nComb', label: 'Comb strips', min: 0, max: 8, step: 1, value: 2, group: 'Organic' },
      { kind: 'range', key: 'flesh', label: 'Machine to flesh', min: 0, max: 1, step: 0.01, value: 0.45, group: 'Organic' },
      { kind: 'range', key: 'holes', label: 'Openings', min: 0, max: 1, step: 0.01, value: 0.1, group: 'Splits' },
      { kind: 'range', key: 'holeLen', label: 'Opening length', min: 0.05, max: 0.4, step: 0.01, value: 0.15, group: 'Splits' },
      { kind: 'range', key: 'holeWidth', label: 'Opening width', min: 0.2, max: 0.9, step: 0.01, value: 0.55, group: 'Splits' },
      { kind: 'range', key: 'breaks', label: 'Breaks', min: 0, max: 1, step: 0.01, value: 0, group: 'Splits' },
      { kind: 'range', key: 'breakLen', label: 'Break length', min: 0.05, max: 0.4, step: 0.01, value: 0.18, group: 'Splits' },
      { kind: 'range', key: 'split', label: 'Split into strands', min: 0, max: 1, step: 0.01, value: 0.6, group: 'Splits' },
      { kind: 'range', key: 'nGlass', label: 'Glass tubes', min: 0, max: 8, step: 1, value: 2, group: 'Machine' },
      { kind: 'range', key: 'nSpine', label: 'Spine columns', min: 0, max: 8, step: 1, value: 1, group: 'Machine' },
      { kind: 'range', key: 'nVert', label: 'Vertebrae', min: 0, max: 8, step: 1, value: 1, group: 'Machine' },
      { kind: 'range', key: 'nSlots', label: 'Slotted recesses', min: 0, max: 8, step: 1, value: 1, group: 'Machine' },
      { kind: 'range', key: 'nPerf', label: 'Perforated tubes', min: 0, max: 8, step: 1, value: 1, group: 'Machine' },
      { kind: 'range', key: 'pipes', label: 'Thin conduits', min: 0, max: 24, step: 1, value: 12, group: 'Machine' },
      { kind: 'range', key: 'contrast', label: 'Size contrast', min: 0, max: 1, step: 0.01, value: 0.5, group: 'Machine' },
      { kind: 'range', key: 'collars', label: 'Collars per tube', min: 0, max: 12, step: 1, value: 5, group: 'Machine' },
      { kind: 'range', key: 'collarVar', label: 'Collar variety', min: 0, max: 1, step: 0.01, value: 0.5, group: 'Machine' },
      { kind: 'range', key: 'ribs', label: 'Ribs', min: 8, max: 192, step: 1, value: 72, group: 'Surface' },
      { kind: 'range', key: 'ribDepth', label: 'Rib depth', min: 0, max: 1, step: 0.01, value: 0.7, group: 'Surface' },
      { kind: 'range', key: 'motion', label: 'Flow amount', min: 0, max: 1, step: 0.01, value: 0, group: 'Flow' },
      { kind: 'range', key: 'mshare', label: 'Tubes with flow', min: 0, max: 1, step: 0.01, value: 0.35, group: 'Flow' },
      { kind: 'range', key: 'mcount', label: 'Bulges per tube', min: 1, max: 4, step: 1, value: 1, group: 'Flow' },
      { kind: 'range', key: 'variety', label: 'Flow variety', min: 0, max: 1, step: 0.01, value: 0.7, group: 'Flow' },
      { kind: 'range', key: 'beat', label: 'Heartbeat', min: 0, max: 1, step: 0.01, value: 0, group: 'Heartbeat' },
      { kind: 'range', key: 'beatShare', label: 'Tubes with heartbeat', min: 0, max: 1, step: 0.01, value: 1, group: 'Heartbeat' },
      { kind: 'range', key: 'beats', label: 'Beats per loop', min: 1, max: 8, step: 1, value: 2, group: 'Heartbeat' },
      { kind: 'select', key: 'beatMode', label: 'Heartbeat runs', value: 'travel', options: [['travel', 'As a surge along each tube'], ['whole', 'Through each whole tube at once']], group: 'Heartbeat' },
      { kind: 'range', key: 'beatVariety', label: 'Heartbeat variety', min: 0, max: 1, step: 0.01, value: 0.3, group: 'Heartbeat' },
      { kind: 'range', key: 'speed', label: 'Motion speed', min: 1, max: 8, step: 1, value: 1, group: 'Motion' },
      { kind: 'range', key: 'crawl', label: 'Rib crawl', min: -8, max: 8, step: 1, value: 0, group: 'Motion' },
    ],
  },
}

// Motion settings of the other patterns sit in their own group.
const MOTION_KEYS = new Set(['motion', 'mcount', 'variety', 'drift', 'speed', 'mloop', 'travel'])
for (const id of ['terrain', 'noise', 'cells', 'waves', 'scales'] as PatternId[]) {
  for (const d of PATTERNS[id].params) if (MOTION_KEYS.has(d.key)) d.group = 'Motion'
}

/** Groups open the first time a pattern is shown. The rest start folded. */
export const OPEN_GROUPS = new Set(['Organic'])

/** True when the pattern changes over the loop by itself. */
export function patternMoves(id: PatternId, P: ParamValues): boolean {
  const keys = new Set(PATTERNS[id].params.map((d) => d.key))
  const n = (k: string) => (keys.has(k) ? Number(P[k]) || 0 : 0)
  return n('motion') > 0 || n('beat') > 0 || n('drift') > 0 || n('crawl') !== 0 || n('travel') !== 0
}

/** Settings that change over the loop outside the pattern itself, such as terrain erosion. */
export function animatedParams(id: PatternId, P: ParamValues, time: number): ParamValues {
  const amount = Number(P.motion) || 0
  if (id !== 'terrain' || amount <= 0) return P
  const speed = Math.max(1, Math.round(Number(P.speed) || 1))
  // Loop: least erosion on the first frame, most halfway, back at the end.
  // Once: grows from the first frame to the last.
  const w = P.mloop === 'once' ? 1 - time : 0.5 + 0.5 * Math.cos(TAU * speed * time)
  return { ...P, erosion: Number(P.erosion) * (1 - amount * w) }
}

/** Patterns that already return 0..1 with meaningful levels. Not stretched. */
export const FIXED_RANGE = new Set<PatternId>(['circuit'])

export function defaultParams(id: PatternId): ParamValues {
  const out: ParamValues = {}
  for (const p of PATTERNS[id].params) out[p.key] = p.value
  return out
}

// ---------- hashing and gradient noise ----------

function mix(h: number): number {
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

function hash(x: number, y: number, s: number): number {
  return mix(Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b9))
}

const rand = (x: number, y: number, s: number) => hash(x, y, s) / 4294967296
const mod = (a: number, p: number) => ((a % p) + p) % p
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const smoothstep = (a: number, b: number, x: number) => {
  if (b <= a) return x < a ? 0 : 1
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const GX = new Float32Array(8)
const GY = new Float32Array(8)
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4 + Math.PI / 8
  GX[i] = Math.cos(a)
  GY[i] = Math.sin(a)
}

/** Gradient noise that repeats every `p` units on both axes. Range about -0.7..0.7. */
function perlin(x: number, y: number, p: number, seed: number): number {
  return perlinXY(x, y, p, p, seed)
}

/** Gradient noise that repeats every `px` units across and `py` units down. */
function perlinXY(x: number, y: number, px: number, py: number, seed: number): number {
  const fl = Math.floor(x)
  const gl = Math.floor(y)
  const fx = x - fl
  const fy = y - gl
  let xa = fl % px
  if (xa < 0) xa += px
  let ya = gl % py
  if (ya < 0) ya += py
  const xb = xa + 1 === px ? 0 : xa + 1
  const yb = ya + 1 === py ? 0 : ya + 1
  // Row hashes are shared by both corners on that row.
  const ha = Math.imul(ya, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9)
  const hb = Math.imul(yb, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9)
  const ca = Math.imul(xa, 0x27d4eb2d)
  const cb = Math.imul(xb, 0x27d4eb2d)
  const g00 = mix(ca ^ ha) & 7
  const g10 = mix(cb ^ ha) & 7
  const g01 = mix(ca ^ hb) & 7
  const g11 = mix(cb ^ hb) & 7
  const n00 = GX[g00] * fx + GY[g00] * fy
  const n10 = GX[g10] * (fx - 1) + GY[g10] * fy
  const n01 = GX[g01] * fx + GY[g01] * (fy - 1)
  const n11 = GX[g11] * (fx - 1) + GY[g11] * (fy - 1)
  const u = fade(fx)
  const v = fade(fy)
  const a = n00 + (n10 - n00) * u
  const b = n01 + (n11 - n01) * u
  return a + (b - a) * v
}

// Each octave's lattice doubles the one before, so grid lines of every
// octave coincide and ridged noise shows creases along them. A different
// sub-cell shift per octave breaks that up. A constant shift keeps the noise
// periodic, so tiling still works.
const OCT_X = new Float32Array(16)
const OCT_Y = new Float32Array(16)
for (let i = 0; i < 16; i++) {
  OCT_X[i] = (i * 0.618034 + 0.31) % 1
  OCT_Y[i] = (i * 0.381966 + 0.73) % 1
}

const SMOOTH = 0
const RIDGED = 1
const BILLOW = 2

function fbm(u: number, v: number, period: number, octaves: number, gain: number, seed: number, style: number): number {
  let sum = 0
  let amp = 1
  let norm = 0
  let p = period
  for (let i = 0; i < octaves; i++) {
    let n = perlin(u * p + OCT_X[i & 15], v * p + OCT_Y[i & 15], p, seed + i * 1013)
    if (style === RIDGED) {
      n = 1 - Math.abs(n) * 1.4
      n *= n
    } else if (style === BILLOW) {
      n = Math.abs(n) * 1.4
    }
    sum += n * amp
    norm += amp
    amp *= gain
    p *= 2
  }
  return sum / norm
}

/** Smooth fbm with separate whole-number periods across and down. Range about -0.5..0.5. */
function fbmXY(u: number, v: number, px: number, py: number, octaves: number, gain: number, seed: number): number {
  let sum = 0
  let amp = 1
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += perlinXY(u * px + OCT_X[i & 15], v * py + OCT_Y[i & 15], px, py, seed + i * 1013) * amp
    norm += amp
    amp *= gain
    px *= 2
    py *= 2
  }
  return sum / norm
}

/** Shortest offset on a unit torus, -0.5..0.5. */
const wrap = (d: number) => d - Math.round(d)
const TAU = Math.PI * 2

/**
 * Musgrave's ridged multifractal. Each octave is weighted by the one before,
 * so fine detail gathers on ridges and valleys stay smooth. Range 0..1.
 */
function ridgedMulti(u: number, v: number, period: number, octaves: number, gain: number, seed: number): number {
  let sum = 0
  let amp = 1
  let norm = 0
  let weight = 1
  let p = period
  for (let i = 0; i < octaves; i++) {
    let s = 1 - Math.abs(perlin(u * p + OCT_X[i & 15], v * p + OCT_Y[i & 15], p, seed + i * 1013)) * 1.4
    if (s < 0) s = 0
    s *= s * weight
    weight = Math.min(1, s * 2)
    sum += s * amp
    norm += amp
    amp *= gain
    p *= 2
  }
  return sum / norm
}

// ---------- patterns ----------

type Fn = (u: number, v: number) => number

function patternFn(id: PatternId, P: ParamValues, seed: number, time: number): Fn {
  const num = (k: string) => Number(P[k])
  switch (id) {
    case 'circuit':
      return circuitFn(P, seed)
    case 'terrain': {
      // Smooth hills blended with ridged multifractal peaks. Valleys and
      // erosion run afterwards, in terrain.ts, because they need the whole map.
      const scale = Math.max(1, Math.round(num('scale')))
      const oct = Math.round(num('octaves'))
      const gain = num('gain')
      const ridges = num('ridges')
      return (u, v) => {
        const hills = fbm(u, v, scale, oct, gain, seed, SMOOTH) * 0.8 + 0.5
        const peaks = ridgedMulti(u, v, scale, oct, gain, seed + 77)
        return hills + (peaks - hills) * ridges
      }
    }
    case 'noise': {
      const scale = Math.max(1, Math.round(num('scale')))
      const oct = Math.round(num('octaves'))
      const gain = num('gain')
      const style = P.style === 'ridged' ? RIDGED : P.style === 'billow' ? BILLOW : SMOOTH
      const amount = num('motion') || 0
      if (amount <= 0) return (u, v) => fbm(u, v, scale, oct, gain, seed, style)
      // Evolve: two more fields turn round a circle, so the loop closes.
      const a = TAU * time * Math.max(1, Math.round(num('speed') || 1))
      const ca = Math.cos(a) * amount
      const sa = Math.sin(a) * amount
      return (u, v) =>
        fbm(u, v, scale, oct, gain, seed, style) * (1 - amount) +
        fbm(u, v, scale, oct, gain, seed + 700, style) * ca +
        fbm(u, v, scale, oct, gain, seed + 701, style) * sa
    }
    case 'cells': {
      const n = Math.max(1, Math.round(num('cells')))
      const jitter = num('jitter')
      const edge = num('edge')
      const style = String(P.style)
      // Rise and fall and drift run a whole number of cycles per loop, so loops are seamless.
      const amount = num('motion') || 0
      const crests = Math.max(1, Math.round(num('mcount') || 1))
      const variety = num('variety') || 0
      const drift = (num('drift') || 0) * 0.3
      const T = time * Math.max(1, Math.round(num('speed') || 1))
      return (u, v) => {
        const x = u * n
        const y = v * n
        const ix = Math.floor(x)
        const iy = Math.floor(y)
        let f1 = 1e9
        let f2 = 1e9
        let id = 0
        let ncx = 0
        let ncy = 0
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const cx = mod(ix + i, n)
            const cy = mod(iy + j, n)
            let px = ix + i + 0.5 + (rand(cx, cy, seed) - 0.5) * jitter
            let py = iy + j + 0.5 + (rand(cx, cy, seed + 1) - 0.5) * jitter
            if (drift > 0) {
              const a = TAU * (T + rand(cx, cy, seed + 3))
              const r = drift * (0.5 + 0.5 * rand(cx, cy, seed + 4))
              px += r * Math.cos(a)
              py += r * Math.sin(a)
            }
            const d = Math.hypot(px - x, py - y)
            if (d < f1) {
              f2 = f1
              f1 = d
              id = hash(cx, cy, seed + 2)
              ncx = cx
              ncy = cy
            } else if (d < f2) {
              f2 = d
            }
          }
        }
        let level = 1
        if (amount > 0) {
          // Variety 0: a wave crosses the map in step. Variety 1: every cell keeps its own time.
          const wave = (crests * (ncx + ncy)) / n
          const phase = wave * (1 - variety) + rand(ncx, ncy, seed + 5) * variety
          const amp = 1 - variety * 0.5 * rand(ncx, ncy, seed + 6)
          level = 1 - amount * amp * (0.5 - 0.5 * Math.cos(TAU * (T + phase)))
        }
        if (style === 'domes') return Math.sqrt(Math.max(0, 1 - f1 * 1.4)) * level
        const ridge = smoothstep(0, edge, f2 - f1)
        if (style === 'edges') return ridge * level
        return ridge * (0.55 + 0.45 * (id / 4294967296)) * level
      }
    }
    case 'waves': {
      const fx = Math.round(num('fx'))
      const fy = Math.round(num('fy'))
      const profile = String(P.profile)
      const travel = Math.round(num('travel') || 0) * time
      return (u, v) => {
        const s = fx * u + fy * v - travel
        const t = s - Math.floor(s)
        if (profile === 'triangle') return 1 - Math.abs(2 * t - 1)
        if (profile === 'saw') return t
        if (profile === 'square') return smoothstep(0.45, 0.55, 1 - Math.abs(2 * t - 1))
        return 0.5 + 0.5 * Math.sin(2 * Math.PI * t)
      }
    }
    case 'bricks': {
      const cols = Math.max(1, Math.round(num('cols')))
      const rows = Math.max(2, Math.round(num('rows') / 2) * 2)
      const offset = num('offset')
      const tile = Math.min(1 / cols, 1 / rows)
      const mortar = num('mortar') * tile
      const bevel = num('bevel') * tile
      const vary = num('vary')
      return (u, v) => {
        const ry = v * rows
        const row = Math.floor(ry)
        const fy = ry - row
        const rx = u * cols + (row % 2) * offset
        const colRaw = Math.floor(rx)
        const fx = rx - colRaw
        const col = mod(colRaw, cols)
        const d = Math.min(Math.min(fx, 1 - fx) / cols, Math.min(fy, 1 - fy) / rows)
        const base = 1 - vary * rand(col, mod(row, rows), seed)
        return smoothstep(mortar, mortar + bevel, d) * base
      }
    }
    case 'wood': {
      // Grain runs across the map. Every ring phase below steps a whole
      // number of rings per map, or uses torus distances, so the map tiles.
      const figure = String(P.figure)
      const rings = Math.max(1, Math.round(num('rings')))
      const wobble = num('wobble')
      const sharp = num('sharp')
      const grain = num('grain')
      const pores = num('pores')
      const heart = rand(0, 0, seed + 41)
      const shift = rand(0, 1, seed + 41)
      const knots = Array.from({ length: Math.round(num('knots') * 8) }, (_, i) => ({
        x: rand(i, 1, seed + 40),
        y: rand(i, 2, seed + 40),
        r: 0.6 + 0.8 * rand(i, 3, seed + 40),
      }))
      const rw = 1 / rings
      return (u, v) => {
        const W = 2 * fbmXY(u, v, 1, 1, 2, 0.5, seed + 5) + 0.6 * fbmXY(u, v, 3, 4, 2, 0.5, seed + 6)
        let ph: number
        if (figure === 'cathedral') {
          // Flat-sawn board: the cut runs at a shallow angle through round
          // rings, so they show as long nested arches. Depth to the tree
          // heart dips once per map, where the innermost rings close.
          const dv = wrap(v - heart + 0.04 * Math.sin(TAU * (u + shift)) + wobble * 0.03 * W)
          const depth = 0.006 + 0.075 * (0.5 + 0.5 * Math.cos(TAU * (u + shift + wobble * 0.08 * W)))
          ph = Math.sqrt(dv * dv + depth * depth) * rings + wobble * 0.6 * W
        } else if (figure === 'quarter') {
          ph = v * rings + wobble * 0.25 * W
        } else {
          ph = v * rings + wobble * rings * 0.35 * W
        }
        let core = 0
        for (const k of knots) {
          // Knots are ovals stretched along the grain, a few rings tall.
          const dx = wrap(u - k.x) / (k.r * rw * 2.5)
          const dy = wrap(v - k.y) / (k.r * rw)
          const d2 = dx * dx + dy * dy
          if (d2 > 25) continue
          ph += 1.6 * k.r * Math.exp(-d2 * 0.25)
          core = Math.max(core, Math.exp(-d2 * 2.5))
        }
        const t = ph - Math.floor(ph)
        // Slow rise through the soft earlywood, then a thin hard latewood line.
        let h = Math.pow(t, 1 + sharp * 6) * (1 - smoothstep(0.92, 1, t))
        if (grain > 0) h += grain * 0.3 * fbmXY(u, v, 4, 96, 3, 0.6, seed + 9)
        if (pores > 0) {
          // Pits stretched along the grain, packed at the start of each ring.
          const p = perlinXY(u * 24, v * 320, 24, 320, seed + 21)
          const where = 0.35 + 0.65 * (1 - smoothstep(0, 0.35, t))
          h -= pores * 0.35 * smoothstep(0.12, 0.3, p) * where
        }
        if (figure === 'quarter') {
          // Medullary rays: short raised flecks across the grain.
          h += 0.18 * smoothstep(0.2, 0.36, perlinXY(u * 6, v * 28, 6, 28, seed + 30))
        }
        return h - core * 0.6
      }
    }
    case 'weave': {
      const n = Math.max(4, Math.round(num('threads') / 4) * 4)
      const style = String(P.style)
      const width = num('width')
      const arch = num('arch')
      const fuzz = num('fuzz')
      const vary = num('vary')
      // +1 where the warp thread (running down) lies over the weft.
      const over = (i: number, j: number) => {
        i = mod(i, n)
        j = mod(j, n)
        if (style === 'twill') return mod(i + j, 4) < 2 ? 1 : -1
        if (style === 'basket') return ((i >> 1) + (j >> 1)) & 1 ? -1 : 1
        return (i + j) & 1 ? -1 : 1
      }
      const sm = (a: number, b: number, t: number) => a + (b - a) * t * t * (3 - 2 * t)
      const thread = (c: number, w: number, e: number) => {
        const q = c / w
        if (q * q >= 1) return 0
        return 0.3 + 0.25 * arch * e + 0.4 * Math.sqrt(1 - q * q)
      }
      return (u, v) => {
        const x = u * n
        const y = v * n
        const i = Math.floor(x)
        const j = Math.floor(y)
        const fx = x - i
        const fy = y - j
        const yc = y - 0.5
        const j0 = Math.floor(yc)
        const eWarp = sm(over(i, j0), over(i, j0 + 1), yc - j0)
        const xc = x - 0.5
        const i0 = Math.floor(xc)
        const eWeft = -sm(over(i0, j), over(i0 + 1, j), xc - i0)
        const ww = width * (1 - vary * 0.35 * rand(mod(i, n), 0, seed + 1))
        const wf = width * (1 - vary * 0.35 * rand(mod(j, n), 1, seed + 2))
        let hw = thread(2 * fx - 1, ww, eWarp)
        let hf = thread(2 * fy - 1, wf, eWeft)
        if (fuzz > 0) {
          if (hw > 0) hw += fuzz * 0.15 * perlinXY(x * 8, y * 1.5, n * 8, n * 1.5, seed + 3)
          if (hf > 0) hf += fuzz * 0.15 * perlinXY(x * 1.5, y * 8, n * 1.5, n * 8, seed + 4)
        }
        return Math.max(hw, hf)
      }
    }
    case 'scales': {
      // Rows half a scale apart, every other row shifted by half a scale.
      // The row above overlaps the one below, so each scale shows its lower arc.
      const n = Math.max(1, Math.round(num('scales')))
      const R = num('overlap')
      const bulge = num('bulge')
      const rim = num('rim')
      const vary = num('vary')
      const amount = num('motion') || 0
      const crests = Math.max(1, Math.round(num('mcount') || 1))
      const variety = num('variety') || 0
      const T = time * Math.max(1, Math.round(num('speed') || 1))
      const rows = n * 2
      return (u, v) => {
        const X = u * n
        const Y = v * n
        const rb = Math.floor(Y * 2)
        for (let r = rb - 2; r <= rb + 2; r++) {
          const off = mod(r, 2) * 0.5
          const cy = r * 0.5
          const c0 = Math.round(X - off)
          let best = R
          let bc = 0
          for (let c = c0 - 1; c <= c0 + 1; c++) {
            const d = Math.hypot(X - c - off, Y - cy)
            if (d < best) {
              best = d
              bc = c
            }
          }
          if (best >= R) continue
          const q = best / R
          const tilt = (Y - cy) / R
          const id = rand(mod(bc, n), mod(r, rows), seed)
          let h = 0.35 + 0.25 * tilt + bulge * 0.35 * Math.sqrt(1 - q * q) + rim * 0.25 * smoothstep(0.72, 0.96, q)
          h *= 1 - vary * 0.4 * id
          if (amount > 0) {
            // A wave runs down the rows, like breathing. Variety adds a random lag per scale.
            const sr = mod(r, rows)
            const phase = (crests * sr) / rows + variety * rand(mod(bc, n), sr, seed + 9)
            h *= 1 - amount * 0.6 * (0.5 - 0.5 * Math.cos(TAU * (T + phase)))
          }
          return h
        }
        return 0
      }
    }
    case 'biomech': {
      // Biomechanical relief built along one flow direction: glass tubes,
      // spine columns, perforated tubes, accordion tubes and comb strips over
      // a finned background, with winding hoses on top.
      // Every count along the flow is a whole number per map, and columns
      // use torus distances across it, so the map tiles.
      const across = P.direction === 'horizontal'
      // Detail: everything shrinks by a whole factor and there is that much
      // more of it, so the map still tiles.
      const D = Math.max(1, Math.round(num('detail') || 1))
      const frac = (x: number) => x - Math.floor(x)
      const R = (i: number, k: number) => rand(i, k, seed + 500)
      // Elements: each kind of column has its own count. Detail repeats them.
      const kindCounts: [number, number][] = [
        [3, num('nGlass')],
        [4, num('nSpine')],
        [6, num('nVert')],
        [7, num('nSlots')],
        [5, num('nPerf')],
        [2, num('nAccordion')],
        [1, num('nComb')],
      ]
      const kinds: number[] = []
      for (let rep = 0; rep < D; rep++) for (const [kd, c] of kindCounts) for (let j = 0; j < Math.round(c || 0); j++) kinds.push(kd)
      // Shuffle by seed, so kinds mix across the map.
      const order = kinds.map((kd, j) => ({ kd, r: R(j, 93) })).sort((a, b) => a.r - b.r).map((o) => o.kd)
      const n = order.length
      const gN = Math.max(4 * D, n)
      const flesh = num('flesh')
      const ribs = Math.max(1, Math.round(num('ribs'))) * D
      const ribDepth = num('ribDepth')
      const amount = num('motion') || 0
      const count = Math.max(1, Math.round(num('mcount') || 1))
      const variety = num('variety') || 0
      const spd = Math.max(1, Math.round(num('speed') || 1))
      const shift = Math.round(num('crawl') || 0) * time
      // Flow: bulges that travel along a tube, like fluid. Count and speed
      // are whole numbers, so both the map and the loop stay seamless.
      // Turbulence varies speed, size and spacing per tube.
      // Only some tubes carry flow. Each one gets its own whole-number speed,
      // so the loop still closes, and with more variety some run backwards.
      const shareRaw = num('mshare')
      const share = Number.isFinite(shareRaw) ? shareRaw : 0.35
      const flowOf = (i: number) => {
        if (amount <= 0 || !flowing.has(i)) return null
        const mult = 1 + Math.floor(R(i, 60) * (1 + 2.99 * variety))
        const dir = R(i, 65) < variety * 0.35 ? -1 : 1
        return {
          sp: spd * mult * dir,
          ph: R(i, 61),
          len: (0.0025 + 0.004 * R(i, 66)) / (D * D),
          size: 1 - variety * 0.5 * R(i, 63),
        }
      }
      const flows = new Map<number, ReturnType<typeof flowOf>>()
      /** Flow bulge height along tube i at position s, 0 to 1. */
      const flow = (s: number, i: number) => {
        if (amount <= 0) return 0
        let fl = flows.get(i)
        if (fl === undefined) {
          fl = flowOf(i)
          flows.set(i, fl)
        }
        if (!fl) return 0
        // count bulges per tube, evenly spaced along the map.
        const f = (frac(s * count - fl.sp * time + fl.ph) - 0.5) / count
        return amount * fl.size * Math.exp(-(f * f) / fl.len)
      }
      // Size contrast: about one column in six becomes a thick main tube,
      // the rest get thinner.
      const contrast = num('contrast') || 0
      // Main tubes come from glass, accordion and perforated tubes when there are any.
      const heroCount = n > 0 ? Math.max(1, Math.round(n / 6)) : 0
      const wide = order.map((_, i) => i).filter((i) => order[i] === 3 || order[i] === 2 || order[i] === 5)
      const rank = (wide.length ? wide : order.map((_, i) => i)).sort((a, b) => R(a, 90) - R(b, 90))
      const hero = new Set(rank.slice(0, heroCount))
      const collars = Math.max(0, Math.round(num('collars') || 0))
      const collarVar = num('collarVar') || 0
      const cols = Array.from({ length: n }, (_, i) => {
        const big = hero.has(i)
        return {
          x: (i + 0.5 + (R(i, 1) - 0.5) * 0.3) / n,
          w: ((0.32 + 0.22 * R(i, 2)) / n) * (big ? 1 + 1.4 * contrast : 1 - 0.45 * contrast),
          lift: big ? 0.08 * contrast : 0,
          kind: order[i],

          f1: 1 + Math.floor(R(i, 3) * 2),
          f2: 2 + Math.floor(R(i, 4) * 2),
          f3: 1 + Math.floor(R(i, 5) * 3),
          p1: R(i, 6),
          p2: R(i, 7),
          p3: R(i, 8),
        }
      })
      // Thin straight conduits in the gaps between columns.
      const pc = Math.round(num('pipes') || 0) * D
      const pipes = Array.from({ length: pc }, (_, i) => ({
        x: (i + 0.5 + (R(i, 40) - 0.5) * 0.8) / pc,
        w: (0.035 + 0.04 * R(i, 41)) / gN,
        bands: 2 + Math.floor(R(i, 42) * 6),
        p: R(i, 43),
      }))
      // Hoses: each one winds its own way. Its path adds three waves with
      // random whole-number frequencies, so no two look alike. Winding scales
      // the waves. One hose is big, the rest smaller, some very thin.
      const hoseCount = Math.round(num('hoses') || 0) * D
      const hoseSizeRaw = num('hoseSize')
      const hoseSize = Number.isFinite(hoseSizeRaw) ? hoseSizeRaw : 1
      const hoseVar = num('hoseVar') || 0
      const windRaw = num('hoseWind')
      const wind = Number.isFinite(windRaw) ? windRaw : 0.35
      const bigHose = Math.floor(R(0, 38) * Math.max(1, hoseCount))
      // Winding variety: each hose bends by its own amount and rhythm, some
      // nearly straight, some coiling, and adds uneven bends from noise.
      const windVarRaw = num('windVar')
      const wv = Number.isFinite(windVarRaw) ? windVarRaw : 0.6
      const hoses = Array.from({ length: hoseCount }, (_, i) => {
        const big = i === bigHose
        const r = ((0.03 + 0.02 * R(i, 24)) / D) * hoseSize * (big ? 1 + 1.3 * hoseVar : 1 - 0.75 * hoseVar * R(i, 26))
        // Thick hoses bend in proportion to their width, so they never look
        // like a straight string of beads.
        const own = Math.max(big ? 0.85 : 0, 1 + wv * (1.4 * R(i, 39) - 0.75))
        const thick = Math.max(1, (r / (0.04 / D)) ** 0.6)
        const amp = ((0.03 + 0.07 * R(i, 21)) / D) * wind * 2 * own * thick
        const spread = Math.round(wv * 2)
        return {
          // Spread across the map, so hoses do not bunch up in one place.
          x: (i + 0.5 + (R(i, 20) - 0.5) * 0.7) / Math.max(1, hoseCount),
          // Thick hoses keep to long, slow bends.
          k: [
            big && thick > 1.2 ? 1 : 1 + Math.floor(R(i, 29) * 2),
            2 + Math.floor(R(i, 30) * (2 + spread)),
            3 + Math.floor(R(i, 31) * (3 + 2 * spread)),
          ],
          a: [
            amp,
            (amp / thick) * (0.2 + (0.4 + 0.5 * wv) * R(i, 32)),
            (amp / thick) * (0.05 + (0.12 + 0.25 * wv) * R(i, 33)),
          ],
          // Uneven bends: periodic noise along the hose, a few per map.
          nk: (2 + Math.floor(R(i, 44) * 2)) * D,
          na: (amp / thick) * wv * 1.2,
          no: R(i, 45) * 50,
          p: [R(i, 23), R(i, 34), R(i, 35)],
          r,
          // The hose swells and narrows unevenly along its length.
          kr: (2 + Math.floor(R(i, 36) * 3)) * D,
          pr: R(i, 37) * 50,
          // Clamps: a few per map, at uneven places.
          bands: (4 + Math.floor(R(i, 25) * 4)) * D,
        }
      })
      // Bend smoothness: no bend is tighter than a few hose widths. Where a
      // path bends tighter, the small fast bends shrink first. The main wave
      // shrinks only if that is not enough.
      const smoothRaw = num('bendSmooth')
      const bendSmooth = Number.isFinite(smoothRaw) ? smoothRaw : 0.5
      // Main wave and small bends, kept apart so they can shrink separately.
      const hoseX = (ho: (typeof hoses)[number], i: number, y: number) => {
        const main = ho.a[0] * Math.sin(TAU * (y * ho.k[0] * D + ho.p[0]))
        let small = 0
        for (let j = 1; j < 3; j++) small += ho.a[j] * Math.sin(TAU * (y * ho.k[j] * D + ho.p[j]))
        if (ho.na > 0) small += ho.na * perlinXY(y * ho.nk + ho.no, 0.5, ho.nk, 4, seed + 720 + i)
        return [main, small]
      }
      hoses.forEach((ho, i) => {
        // Even at 0 a bend stays wider than the hose itself.
        const minR = ho.r * (1.2 + 4 * bendSmooth)
        const N = 360 * D
        const e = 1 / N
        // First and second derivatives of both parts along the hose.
        const m1: number[] = [], m2: number[] = [], s1: number[] = [], s2: number[] = []
        for (let j = 0; j < N; j++) {
          const y = j / N
          const [ma, sa] = hoseX(ho, i, y - e)
          const [mb, sb] = hoseX(ho, i, y)
          const [mc, sc] = hoseX(ho, i, y + e)
          m1.push((mc - ma) / (2 * e))
          m2.push((mc - 2 * mb + ma) / (e * e))
          s1.push((sc - sa) / (2 * e))
          s2.push((sc - 2 * sb + sa) / (e * e))
        }
        // Radius of curvature: (1 + x'²)^1.5 / |x''|, for main·f + small·g.
        const fits = (f: number, g: number) =>
          m1.every((_, j) => {
            const x1 = f * m1[j] + g * s1[j]
            return (1 + x1 * x1) ** 1.5 >= minR * Math.abs(f * m2[j] + g * s2[j])
          })
        const solve = (ok: (t: number) => boolean) => {
          let lo = 0
          let hi = 1
          for (let it = 0; it < 14; it++) {
            const mid = (lo + hi) / 2
            if (ok(mid)) lo = mid
            else hi = mid
          }
          return lo
        }
        if (fits(1, 1)) return
        if (fits(1, 0)) {
          const g = solve((t) => fits(1, t))
          for (let j = 1; j < 3; j++) ho.a[j] *= g
          ho.na *= g
          return
        }
        const f = solve((t) => fits(t, 0))
        ho.a[0] *= f
        ho.a[1] = ho.a[2] = 0
        ho.na = 0
      })
      // Breaks: places where a tube thins out like ink spreading in water,
      // frays into strands with uneven edges, and parts.
      const breaks = num('breaks') || 0
      const breakLen = (num('breakLen') || 0.18) / D
      const split = num('split') || 0
      const gapsFor = (i: number) =>
        Array.from({ length: Math.round(breaks * (1 + 2 * R(i, 70)) * D) }, (_, j) => ({
          y: R(i * 16 + j, 71),
          L: breakLen * (0.6 + 0.8 * R(i * 16 + j, 72)),
          strands: split > 0 ? 2 + (R(i * 16 + j, 73) < 0.35 ? 1 : 0) : 1,
          ph: R(i * 16 + j, 74),
        }))
      const colGaps = cols.map((_, i) => gapsFor(i))
      const hoseGaps = hoses.map((_, i) => gapsFor(100 + i))
      // Openings: an oval hole in the middle of a tube. The tube parts round
      // it into two strands, like muscle round a gap, then joins again.
      const holes = num('holes') || 0
      const holeLen = (num('holeLen') || 0.15) / D
      const holeWidth = num('holeWidth') || 0.55
      // Openings sit at even steps along the tube, so two never overlap.
      const holesFor = (i: number, w: number) => {
        // About holes × 4 openings per tube at Detail 1, rounded at random.
        const m = Math.floor(holes * 4 * D * (0.5 + R(i, 80)) + R(i, 86))
        const p0 = R(i, 85)
        return Array.from({ length: m }, (_, j) => ({
          y: p0 + (j + 0.5 + (R(i * 16 + j, 81) - 0.5) * 0.3) / m,
          L: Math.min(Math.max(holeLen * (0.6 + 0.8 * R(i * 16 + j, 82)), Math.min(3 * holeWidth * w, 2.2 * holeLen)), 0.42 / m),
          wd: holeWidth * (0.7 + 0.3 * R(i * 16 + j, 83)),
          off: (R(i * 16 + j, 84) - 0.5) * 0.3,
        }))
      }
      // Only organic columns split; machine parts stay whole.
      const colHoles = cols.map((c, i) => (c.kind >= 3 ? [] : holesFor(i, c.w)))
      const hoseHoles = hoses.map((ho, i) => holesFor(100 + i, ho.r))
      type Hole = ReturnType<typeof holesFor>[number]
      // holeAt splits a tube round an opening into two round strands, like a
      // Y that joins again. It writes the distance from the nearest strand's
      // centre line (HD) and that strand's half width (HW).
      let HW = 0
      let HD = 0
      const holeAt = (d: number, y: number, w: number, hs: Hole[], id: number) => {
        let e = 0
        let t = 0
        let ho: Hole | null = null
        for (const h of hs) {
          const tt = wrap(y - h.y) / h.L
          const ee = 1 - tt * tt
          if (ee > e) {
            e = ee
            t = tt
            ho = h
          }
        }
        HW = w
        HD = d
        if (!ho) return
        // The strands part and meet smoothly, like the arms of a Y.
        const o = smoothstep(0, 1, e)
        // Each strand bows out and thins by its own uneven amount, a wave or
        // two along the opening whatever its length.
        const nL = perlinXY(t * 1.2 + id * 1.7 + ho.off * 9, 0.5, 64, 4, seed + 660)
        const nR = perlinXY(t * 1.2 + id * 1.7 + ho.off * 9, 2.5, 64, 4, seed + 661)
        const mid = ho.off * w * o
        const cL = mid - w * 1.3 * ho.wd * o * (1 + 0.35 * nL)
        const cR = mid + w * 1.3 * ho.wd * o * (1 + 0.35 * nR)
        const wL = w * (1 - 0.55 * ho.wd * o) * (1 + 0.2 * nR)
        const wR = w * (1 - 0.55 * ho.wd * o) * (1 + 0.2 * nL)
        if (Math.abs(d - cL) / wL < Math.abs(d - cR) / wR) {
          HD = d - cL
          HW = wL
        } else {
          HD = d - cR
          HW = wR
        }
      }
      /**
       * Distance across a tube, in tube widths, from the nearest strand.
       * d: signed distance from the tube centre line. Returns 2 in a gap.
       */
      const strandQ = (d: number, y: number, w: number, gaps: ReturnType<typeof gapsFor>, id: number) => {
        let core = 1
        let g: ReturnType<typeof gapsFor>[number] | null = null
        let gdy = 0
        for (const gp of gaps) {
          const dy = wrap(y - gp.y)
          const t = Math.abs(dy) / gp.L
          if (t >= 1) continue
          const c = smoothstep(0.15, 1, t)
          if (c < core) {
            core = c
            g = gp
            gdy = dy
          }
        }
        if (!g) return d / w
        if (core <= 0) return 2
        const open = 1 - core
        let ws = w * Math.pow(core, 0.7) * (1 - split * open * 0.45)
        // Uneven, inky edges near the break.
        ws *= 1 + 0.35 * open * perlinXY(d * 40 * D + id * 3.1, y * 40 * D, 40 * D, 40 * D, seed + 600)
        const sep = split * w * open * 1.6
        let best = 2
        for (let k = 0; k < g.strands; k++) {
          const o = (k - (g.strands - 1) / 2) * sep + split * open * w * 0.35 * Math.sin(TAU * ((gdy / g.L) * 1.5 + g.ph + k * 0.37))
          const q = (d - o) / ws
          if (Math.abs(q) < Math.abs(best)) best = q
        }
        return best
      }
      // Smooth maximum: hard joins for machine, soft blends for flesh.
      const k = 0.005 + flesh * 0.06
      const smax = (a: number, b: number) => {
        const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (a - b)) / k))
        return b + (a - b) * h + k * h * (1 - h)
      }
      // Heartbeat: a double beat, like a heart, that runs through the tubes.
      // Beats per loop is a whole number, so the loop closes.
      const beat = num('beat') || 0
      const beatShareRaw = num('beatShare')
      const beatShare = Number.isFinite(beatShareRaw) ? beatShareRaw : 1
      const beats = Math.max(1, Math.round(num('beats') || 1))
      const surge = P.beatMode !== 'whole'
      const beatVariety = num('beatVariety') || 0
      const lubDub = (ph: number) => {
        const a = (ph - Math.round(ph)) / 0.06
        const b = wrap(ph - 0.17) / 0.06
        return Math.exp(-a * a) + 0.6 * Math.exp(-b * b)
      }
      /** Heartbeat swelling of tube i at position s along it, 0 to 1. */
      const pulse = (s: number, i: number) => {
        if (beat <= 0 || !beating.has(i)) return 0
        // Variety: each tube gets the beat a little later, and the surge is uneven.
        const delay = beatVariety * 0.3 * R(i, 67)
        const along = surge ? s * (R(i, 68) < beatVariety * 0.4 ? -1 : 1) : 0
        const rough = 1 + beatVariety * 0.6 * perlinXY(s * 6 + i * 1.9, time * beats * 2, 6, 2 * beats, seed + 690)
        return beat * Math.max(0, rough) * lubDub(time * beats - along - delay)
      }
      const fin = (f: number) => smoothstep(0.12, 0.32, f) * (1 - smoothstep(0.62, 0.84, f))
      // Tubes with flow: exactly that share of the columns and of the hoses.
      const pick = (ids: number[]) => ids.sort((a, b) => R(a, 64) - R(b, 64)).slice(0, Math.round(share * ids.length))
      const flowing = new Set([...pick(cols.map((_, i) => i)), ...pick(hoses.map((_, i) => 100 + i))])
      const pickBeat = (ids: number[]) => ids.sort((a, b) => R(a, 69) - R(b, 69)).slice(0, Math.round(beatShare * ids.length))
      const beating = new Set([...pickBeat(cols.map((_, i) => i)), ...pickBeat(hoses.map((_, i) => 100 + i))])
      return (u0, v0) => {
        const x = across ? v0 : u0
        const y = across ? u0 : v0
        // Background: narrow strips of fine fins, like radiator grilles.
        // An even strip count, so the alternating fin offset tiles.
        const sN = 2 * Math.round(gN * 2.5)
        const strip = frac(x * sN)
        const stripMask = smoothstep(0.06, 0.18, strip) * (1 - smoothstep(0.82, 0.94, strip))
        let h = 0.08 + 0.26 * ribDepth * stripMask * fin(frac(y * ribs * 1.5 + shift + mod(Math.floor(x * sN), 2) * 0.5))
        for (const pp of pipes) {
          const q = wrap(x - pp.x) / pp.w
          if (q * q >= 1) continue
          const band = 1 - smoothstep(0.02, 0.04, Math.abs(frac(y * pp.bands * D + pp.p) - 0.5) - 0.45)
          h = Math.max(h, 0.32 + 0.18 * Math.sqrt(1 - q * q) + 0.06 * band)
        }
        let perf = 0
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i]
          // Machine parts run straight and keep their width.
          const soft = c.kind >= 3 ? 0.2 : 1
          const sway = (flesh * 0.18 * soft) / gN
          const s1 = TAU * (y * c.f1 * D + c.p1)
          const s2 = TAU * (y * c.f2 * D + c.p2)
          const cx = c.x + sway * (Math.sin(s1) + 0.4 * Math.sin(s2))
          const slope = sway * TAU * D * (c.f1 * Math.cos(s1) + 0.4 * c.f2 * Math.cos(s2))
          const bulge = flow(y, i) + pulse(y, i)
          const w = c.w * (1 + soft * flesh * 0.45 * Math.sin(TAU * (y * c.f3 * D + c.p3))) * (1 + bulge * 0.6)
          const d = wrap(x - cx) / Math.sqrt(1 + slope * slope)
          if (Math.abs(d) > w * 2.5) continue
          holeAt(d, y, w, colHoles[i], i)
          const q = strandQ(HD, y, HW, colGaps[i], i)
          if (q * q >= 1) continue
          const prof = Math.sqrt(1 - q * q)
          let ch: number
          if (c.kind === 1) {
            // Comb strip: flat slats with rounded ends and a centre groove.
            const ends = 1 - smoothstep(0.75, 0.95, Math.abs(q))
            ch = 0.3 + 0.12 * prof + ribDepth * 0.34 * fin(frac(y * ribs + shift)) * ends
            ch -= 0.08 * (1 - smoothstep(0.03, 0.08, Math.abs(q)))
          } else if (c.kind === 2) {
            // Ribbed hose, like an accordion pipe.
            const rib = 0.5 + 0.5 * Math.cos(TAU * (y * ribs * 0.5 + shift))
            ch = 0.45 + 0.32 * prof * (1 - ribDepth * 0.3 * (1 - rib * rib))
          } else if (c.kind === 3) {
            // Glass tube held in metal: smooth glass, a thin rail on each side,
            // and hard-edged collars round it at uneven steps.
            const g = Math.abs(q)
            const gl = 1 - (q / 0.76) ** 2
            ch = gl > 0 ? 0.4 + 0.38 * Math.sqrt(gl) : 0.3
            const rq = (g - 0.87) / 0.11
            if (rq * rq < 1) ch = Math.max(ch, 0.56 + 0.24 * Math.sqrt(1 - rq * rq))
            // Collars: thin metal bands. Variety shifts their spacing, skips
            // some, and mixes thin bands with wider ones.
            const cn = collars * D
            if (cn > 0) {
              const cy = y * cn + R(i, 12)
              const cell = Math.floor(cy)
              const cr = (k: number) => rand(mod(cell, cn), i, seed + 700 + k)
              if (cr(0) >= collarVar * 0.35) {
                const f = Math.abs(frac(cy) - 0.5 - (cr(1) - 0.5) * collarVar * 0.6) / cn
                // Half width in map units: thin by default, some wider with variety.
                const wide = (0.0025 + 0.006 * collarVar * cr(2) ** 2) / D
                if (f < wide) {
                  // Flat top with sharp bevelled edges.
                  ch = Math.max(ch, 0.84 + 0.08 * prof - 0.25 * smoothstep(0.75, 1, f / wide))
                }
                // A small bolt on each rail beside the collar.
                const bq = (g - 0.87) / 0.13
                const by = (f - wide - 0.004 / D) / (0.004 / D)
                if (bq * bq + by * by < 1) ch = Math.max(ch, 0.74 + 0.14 * Math.sqrt(1 - bq * bq - by * by))
              }
            }
            // A thin inner core seen through the glass.
            const core = 1 - (q / 0.16) ** 2
            if (core > 0) ch += 0.05 * Math.sqrt(core)
          } else if (c.kind === 4) {
            // Spine column: vertebrae with a sharp ridge that rise and drop off
            // hard, with thin spikes swept back on both sides, and a row of
            // small holes between the spikes.
            const g = Math.abs(q)
            const vN = Math.max(4, Math.round(ribs * 0.1))
            const vy = frac(y * vN + shift)
            const notch = smoothstep(0.86, 0.9, vy)
            ch = 0.28 + 0.08 * prof
            const ridge = 1 - g / 0.42
            if (ridge > 0) ch = Math.max(ch, (0.5 + 0.45 * Math.sqrt(ridge) * (0.45 + 0.55 * vy)) * (1 - 0.6 * notch))
            if (g > 0.3) {
              const t = (g - 0.3) / 0.7
              const sp = vy - 0.25 - 0.45 * t
              const dist = Math.abs(sp - Math.round(sp))
              const thick = 0.16 * (1 - t)
              if (dist < thick) ch = Math.max(ch, 0.42 + 0.38 * (1 - dist / thick) * (1 - 0.7 * t))
              const hp = vy - 0.62 - 0.35 * t
              const hx = (g - 0.62) / 0.1
              const hy = (hp - Math.round(hp)) / 0.11
              if (hx * hx + hy * hy < 1) perf = Math.max(perf, 1 - smoothstep(0.5, 1, hx * hx + hy * hy))
            }
          } else if (c.kind === 5) {
            // Perforated tube: a sharp keel down the middle and two rows of
            // oval holes, cut in, not raised.
            const g = Math.abs(q)
            ch = 0.46 + 0.3 * prof
            const keel = 1 - g / 0.1
            if (keel > 0) ch += 0.12 * keel
            const pn = Math.max(4, Math.round(ribs * 0.3))
            const py = frac(y * pn + shift + (q < 0 ? 0.5 : 0))
            const hx = (g - 0.52) / 0.16
            const hy = (py - 0.5) / 0.3
            if (hx * hx + hy * hy < 1) perf = Math.max(perf, 1 - smoothstep(0.4, 1, hx * hx + hy * hy))
          } else if (c.kind === 6) {
            // Vertebrae: rounded blocks stacked along the column, a dark round
            // hole in each joint, and a rounded process out to one side.
            const vN = Math.max(4, Math.round(ribs * 0.09))
            const vy = frac(y * vN + shift)
            const side = c.p1 < 0.5 ? -1 : 1
            const bx = q / 0.7
            const byv = (vy - 0.5) / 0.47
            const sq = Math.pow(Math.abs(bx), 4) + Math.pow(Math.abs(byv), 4)
            ch = 0.26 + 0.06 * prof
            if (sq < 1) ch = Math.max(ch, 0.5 + 0.38 * Math.pow(1 - sq, 0.35))
            // The process: a lobe from the block's side, out to the column edge.
            const px = (q * side - 0.74) / 0.22
            const pyv = (vy - 0.42) / 0.17
            const pr = px * px + pyv * pyv
            if (pr < 1) ch = Math.max(ch, 0.46 + 0.26 * Math.sqrt(1 - pr))
            // Joint hole between blocks.
            const jx = q / 0.34
            const jy = Math.abs(vy - 0.5) - 0.5
            const jr = jx * jx + (jy / 0.13) ** 2
            if (jr < 1) perf = Math.max(perf, 1 - smoothstep(0.35, 1, jr))
          } else if (c.kind === 7) {
            // Slotted recess: a smooth housing with long windows cut into it.
            // In each window, rounded bars run across over deep slots, like gills.
            const g = Math.abs(q)
            ch = 0.5 + 0.25 * prof
            const wn = Math.max(1, Math.round(D * (1 + 2 * c.p2)))
            const wy = frac(y * wn + c.p3)
            // Window: most of each step, inside the housing's rim.
            const inY = smoothstep(0.08, 0.12, wy) * (1 - smoothstep(0.86, 0.9, wy))
            const inX = 1 - smoothstep(0.7, 0.78, g)
            const win = inY * inX
            if (win > 0) {
              const bars = Math.max(8, Math.round(ribs * 0.35))
              const by = frac(y * bars + shift)
              // Rounded bar across, ending in a rounded tip before the far wall.
              const bar = Math.sqrt(Math.max(0, 1 - ((by - 0.5) / 0.3) ** 2))
              const tip = 1 - smoothstep(0.5, 0.7, q * (c.p1 < 0.5 ? 1 : -1))
              const inside = 0.08 + 0.32 * bar * tip
              ch = ch * (1 - win) + inside * win
              perf = Math.max(perf, win * (1 - smoothstep(0, 0.35, bar * tip)))
            }
          } else ch = 0
          h = smax(h, ch + c.lift + 0.12 * bulge * prof)
          if (perf > 0) {
            h += (0.04 - h) * perf
            perf = 0
          }
        }
        for (let i = 0; i < hoses.length; i++) {
          const ho = hoses[i]
          let px = ho.x
          let slope = 0
          for (let j = 0; j < 3; j++) {
            if (!ho.a[j]) continue
            const a = TAU * (y * ho.k[j] * D + ho.p[j])
            px += ho.a[j] * Math.sin(a)
            slope += ho.a[j] * TAU * ho.k[j] * D * Math.cos(a)
          }
          if (ho.na > 0) {
            // Noise bends, with the slope from a small step either side.
            const bend = (t: number) => perlinXY(t * ho.nk + ho.no, 0.5, ho.nk, 4, seed + 720 + i)
            const e = 0.002 / D
            px += ho.na * bend(y)
            slope += (ho.na * (bend(y + e) - bend(y - e))) / (2 * e)
          }
          const bulge = flow(y, 100 + i) + pulse(y, 100 + i)
          const d = wrap(x - px) / Math.sqrt(1 + slope * slope)
          const swell = 1 + 0.45 * perlinXY(y * ho.kr + ho.pr, 1.5, ho.kr, 4, seed + 740 + i)
          const hr = ho.r * swell * (1 + bulge * 0.7)
          if (Math.abs(d) > hr * 2.5) continue
          holeAt(d, y, hr, hoseHoles[i], 100 + i)
          const q = strandQ(HD, y, HW, hoseGaps[i], 100 + i)
          if (q * q >= 1) continue
          const prof = Math.sqrt(1 - q * q)
          // Metal clamps: about half the steps get one, a little off the step.
          const cy = y * ho.bands + ho.p[0]
          const cell = mod(Math.floor(cy), ho.bands)
          const keep = rand(cell, i, seed + 730) < 0.45 ? 1 : 0
          const cf = frac(cy) - 0.5 - (rand(cell, i, seed + 731) - 0.5) * 0.5
          const band = keep * (1 - smoothstep(0.03, 0.06, Math.abs(cf) - 0.02))
          const rib = 0.5 + 0.5 * Math.cos(TAU * (y * ribs * 0.25 + shift))
          h = smax(h, 0.72 + 0.25 * prof - ribDepth * 0.08 * prof * (1 - rib * rib) + 0.08 * band * prof + 0.1 * bulge * prof)
        }
        return h
      }
    }
  }
}

/** Renders rows y0..y1 of a size × size pattern, before range stretching. */
export function renderRows(
  id: PatternId,
  params: ParamValues,
  seed: number,
  warp: number,
  size: number,
  y0: number,
  y1: number,
  flowX = 0,
  flowY = 0,
  time = 0,
): Float32Array {
  const fn = patternFn(id, params, seed, time)
  const out = new Float32Array((y1 - y0) * size)
  const w = warp * 0.3
  let i = 0
  for (let y = y0; y < y1; y++) {
    const v0 = (y + 0.5) / size
    for (let x = 0; x < size; x++) {
      let u = (x + 0.5) / size
      let v = v0
      if (w > 0) {
        // The warp field is periodic, so any offset keeps the map tiling.
        const du = fbm(u + flowX, v0 + flowY, 3, 4, 0.5, seed + 911, SMOOTH)
        const dv = fbm(u + flowX, v0 + flowY, 3, 4, 0.5, seed + 577, SMOOTH)
        u += du * w
        v += dv * w
        u -= Math.floor(u)
        v -= Math.floor(v)
      }
      out[i++] = fn(u, v)
    }
  }
  return out
}

/** Stretches values to 0..1 in place. A flat map becomes 0.5. */
export function stretch(h: Float32Array): Float32Array {
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < h.length; i++) {
    if (h[i] < min) min = h[i]
    if (h[i] > max) max = h[i]
  }
  const range = max - min
  for (let i = 0; i < h.length; i++) h[i] = range > 1e-9 ? (h[i] - min) / range : 0.5
  return h
}
