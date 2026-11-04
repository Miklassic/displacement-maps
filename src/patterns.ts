import { circuitFn } from './circuit'
import type { ParamValues, PatternId } from './types'

// Every pattern is periodic over the unit square, so every map tiles.
// Cell counts and frequencies are integers for that reason.

export type ParamDef =
  | { kind: 'range'; key: string; label: string; min: number; max: number; step: number; value: number }
  | { kind: 'select'; key: string; label: string; options: [string, string][]; value: string }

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
    ],
  },
  noise: {
    label: 'Noise',
    params: [
      { kind: 'select', key: 'style', label: 'Style', value: 'smooth', options: [['smooth', 'Smooth'], ['ridged', 'Ridged'], ['billow', 'Billow']] },
      { kind: 'range', key: 'scale', label: 'Scale', min: 1, max: 32, step: 1, value: 4 },
      { kind: 'range', key: 'octaves', label: 'Detail', min: 1, max: 10, step: 1, value: 6 },
      { kind: 'range', key: 'gain', label: 'Roughness', min: 0.2, max: 0.8, step: 0.01, value: 0.5 },
    ],
  },
  cells: {
    label: 'Cells',
    params: [
      { kind: 'select', key: 'style', label: 'Style', value: 'stones', options: [['stones', 'Stones'], ['edges', 'Cracks'], ['domes', 'Domes']] },
      { kind: 'range', key: 'cells', label: 'Cells', min: 2, max: 64, step: 1, value: 8 },
      { kind: 'range', key: 'jitter', label: 'Randomness', min: 0, max: 1, step: 0.01, value: 0.9 },
      { kind: 'range', key: 'edge', label: 'Edge width', min: 0, max: 0.5, step: 0.01, value: 0.12 },
    ],
  },
  waves: {
    label: 'Waves',
    params: [
      { kind: 'select', key: 'profile', label: 'Profile', value: 'sine', options: [['sine', 'Sine'], ['triangle', 'Triangle'], ['saw', 'Sawtooth'], ['square', 'Square']] },
      { kind: 'range', key: 'fx', label: 'Waves across', min: 0, max: 64, step: 1, value: 8 },
      { kind: 'range', key: 'fy', label: 'Waves down', min: 0, max: 64, step: 1, value: 0 },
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
  const fl = Math.floor(x)
  const gl = Math.floor(y)
  const fx = x - fl
  const fy = y - gl
  let xa = fl % p
  if (xa < 0) xa += p
  let ya = gl % p
  if (ya < 0) ya += p
  const xb = xa + 1 === p ? 0 : xa + 1
  const yb = ya + 1 === p ? 0 : ya + 1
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

function patternFn(id: PatternId, P: ParamValues, seed: number): Fn {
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
      return (u, v) => fbm(u, v, scale, oct, gain, seed, style)
    }
    case 'cells': {
      const n = Math.max(1, Math.round(num('cells')))
      const jitter = num('jitter')
      const edge = num('edge')
      const style = String(P.style)
      return (u, v) => {
        const x = u * n
        const y = v * n
        const ix = Math.floor(x)
        const iy = Math.floor(y)
        let f1 = 1e9
        let f2 = 1e9
        let id = 0
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const cx = mod(ix + i, n)
            const cy = mod(iy + j, n)
            const px = ix + i + 0.5 + (rand(cx, cy, seed) - 0.5) * jitter
            const py = iy + j + 0.5 + (rand(cx, cy, seed + 1) - 0.5) * jitter
            const d = Math.hypot(px - x, py - y)
            if (d < f1) {
              f2 = f1
              f1 = d
              id = hash(cx, cy, seed + 2)
            } else if (d < f2) {
              f2 = d
            }
          }
        }
        if (style === 'domes') return Math.sqrt(Math.max(0, 1 - f1 * 1.4))
        const ridge = smoothstep(0, edge, f2 - f1)
        if (style === 'edges') return ridge
        return ridge * (0.55 + 0.45 * (id / 4294967296))
      }
    }
    case 'waves': {
      const fx = Math.round(num('fx'))
      const fy = Math.round(num('fy'))
      const profile = String(P.profile)
      return (u, v) => {
        const s = fx * u + fy * v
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
): Float32Array {
  const fn = patternFn(id, params, seed)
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
