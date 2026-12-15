import { curveLut, isIdentity } from './curve'
import { FIXED_RANGE, animatedParams, renderRows, stretch } from './patterns'
import { terrainPost } from './terrain'
import type { BlendMode, Job, LayerSource } from './types'

// All sizes in a Job are fractions of the map width, so a 512 px preview
// and a 4096 px export give the same result.

/** One layer, stretched to 0..1. */
function renderLayer(src: LayerSource, size: number): Float32Array {
  let h: Float32Array
  if (src.kind === 'procedural') {
    h = src.raw ?? renderRows(src.pattern, src.params, src.seed, src.warp, size, 0, size, src.flowX, src.flowY, src.time)
    if (!FIXED_RANGE.has(src.pattern)) stretch(h)
    if (src.pattern === 'terrain') terrainPost(h, size, animatedParams('terrain', src.params, src.time ?? 0), src.seed)
  } else {
    h = src.tileable ? makeTileable(src.lum, size, src.blend) : src.lum
  }
  if (src.invert) for (let i = 0; i < h.length; i++) h[i] = 1 - h[i]
  return h
}

function blend(h: Float32Array, l: Float32Array, mode: BlendMode, o: number) {
  const n = h.length
  switch (mode) {
    case 'add':
      for (let i = 0; i < n; i++) h[i] += l[i] * o
      break
    case 'subtract':
      for (let i = 0; i < n; i++) h[i] -= l[i] * o
      break
    case 'detail':
      for (let i = 0; i < n; i++) h[i] += (l[i] - 0.5) * o
      break
    case 'multiply':
      for (let i = 0; i < n; i++) h[i] *= 1 - o + o * l[i]
      break
    case 'max':
      for (let i = 0; i < n; i++) if (l[i] > h[i]) h[i] += (l[i] - h[i]) * o
      break
    case 'min':
      for (let i = 0; i < n; i++) if (l[i] < h[i]) h[i] += (l[i] - h[i]) * o
      break
  }
}

export function buildHeight(job: Job): Float32Array {
  const { size, layers, adjust } = job
  let h: Float32Array | null = null
  let wrap = true

  for (const src of layers) {
    const l = renderLayer(src, size)
    wrap &&= src.kind === 'procedural' || src.tileable
    if (!h) {
      h = l
      if (src.opacity < 1) for (let i = 0; i < h.length; i++) h[i] *= src.opacity
    } else {
      blend(h, l, src.mode, src.opacity)
    }
  }
  if (!h) h = new Float32Array(size * size).fill(0.5)

  if (adjust.flatten > 0) {
    const low = gaussBlur(h, size, (adjust.flatten / 100) * size, wrap)
    for (let i = 0; i < h.length; i++) h[i] = h[i] - low[i] + 0.5
  }

  if (adjust.blur > 0) h = gaussBlur(h, size, (adjust.blur / 100) * size, wrap)

  if (adjust.stretch) stretch(h)

  const black = adjust.black
  const span = Math.max(1e-6, adjust.white - adjust.black)
  const inv = 1 / adjust.gamma
  const contrast = adjust.contrast
  const lut = isIdentity(adjust.curve) ? null : curveLut(adjust.curve)
  const last = lut ? lut.length - 1 : 0
  const steps = Math.round(adjust.terraces)
  const flat = adjust.terraceFlat
  for (let i = 0; i < h.length; i++) {
    let v = (h[i] - black) / span
    v = v < 0 ? 0 : v > 1 ? 1 : v
    if (inv !== 1) v = Math.pow(v, inv)
    if (contrast !== 1) {
      v = 0.5 + (v - 0.5) * contrast
      v = v < 0 ? 0 : v > 1 ? 1 : v
    }
    if (lut) {
      const p = v * last
      const k = Math.min(last - 1, Math.floor(p))
      v = lut[k] + (lut[k + 1] - lut[k]) * (p - k)
    }
    if (steps > 0) {
      // Each step stays flat for `flat` of its width, then rises smoothly.
      const t = v * steps
      const k = Math.min(steps - 1, Math.floor(t))
      const f = t - k
      const r = flat >= 1 ? (f < 1 ? 0 : 1) : Math.min(1, Math.max(0, (f - flat) / (1 - flat)))
      v = (k + r * r * (3 - 2 * r)) / steps
    }
    h[i] = adjust.invert ? 1 - v : v
  }

  if (adjust.island > 0) applyIsland(h, size, adjust.island, adjust.islandSize)
  return h
}

/** Fades height to 0 towards the edges with a round falloff. */
function applyIsland(h: Float32Array, n: number, amount: number, radius: number) {
  const inner = radius * 0.35
  for (let y = 0; y < n; y++) {
    const dy = ((y + 0.5) / n - 0.5) * 2
    for (let x = 0; x < n; x++) {
      const dx = ((x + 0.5) / n - 0.5) * 2
      const r = Math.sqrt(dx * dx + dy * dy)
      let t = (r - inner) / Math.max(1e-6, radius - inner)
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const mask = 1 - t * t * (3 - 2 * t)
      h[y * n + x] *= 1 - amount + amount * mask
    }
  }
}

/**
 * Cross-fades the image with a copy shifted by half its width, then repeats
 * that vertically. The shifted copy covers the original's outer edges, and
 * the original covers the copy's seam in the middle.
 */
function makeTileable(src: Float32Array, n: number, blend: number): Float32Array {
  const half = n >> 1
  const weight = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const edge = Math.min(i, n - 1 - i) / n
    const t = blend <= 0 ? 1 : Math.min(1, edge / blend)
    weight[i] = t * t * (3 - 2 * t)
  }
  const a = new Float32Array(n * n)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const w = weight[x]
      const shifted = src[y * n + ((x + half) % n)]
      a[y * n + x] = shifted + (src[y * n + x] - shifted) * w
    }
  }
  const b = new Float32Array(n * n)
  for (let y = 0; y < n; y++) {
    const w = weight[y]
    const ys = ((y + half) % n) * n
    for (let x = 0; x < n; x++) {
      const shifted = a[ys + x]
      b[y * n + x] = shifted + (a[y * n + x] - shifted) * w
    }
  }
  return b
}

/** Gaussian blur approximated by three box blurs. `sigma` is in pixels. */
export function gaussBlur(src: Float32Array, n: number, sigma: number, wrap: boolean): Float32Array {
  if (sigma < 0.3) return src
  const boxes = boxSizes(sigma, 3)
  let a = src.slice()
  let b = new Float32Array(n * n)
  for (const w of boxes) {
    const r = (w - 1) >> 1
    if (r < 1) continue
    boxPass(a, b, n, r, wrap, true)
    boxPass(b, a, n, r, wrap, false)
  }
  return a
}

function boxSizes(sigma: number, count: number): number[] {
  const ideal = Math.sqrt((12 * sigma * sigma) / count + 1)
  let wl = Math.floor(ideal)
  if (wl % 2 === 0) wl--
  const wu = wl + 2
  const m = Math.round((12 * sigma * sigma - count * wl * wl - 4 * count * wl - 3 * count) / (-4 * wl - 4))
  const out: number[] = []
  for (let i = 0; i < count; i++) out.push(i < m ? wl : wu)
  return out
}

function boxPass(src: Float32Array, dst: Float32Array, n: number, r: number, wrap: boolean, horizontal: boolean) {
  const len = 2 * r + 1
  const scale = 1 / len
  const idx = wrap
    ? (i: number) => ((i % n) + n) % n
    : (i: number) => (i < 0 ? 0 : i >= n ? n - 1 : i)
  for (let line = 0; line < n; line++) {
    const base = horizontal ? line * n : line
    const step = horizontal ? 1 : n
    let sum = 0
    for (let i = -r; i <= r; i++) sum += src[base + idx(i) * step]
    for (let i = 0; i < n; i++) {
      dst[base + i * step] = sum * scale
      sum += src[base + idx(i + r + 1) * step] - src[base + idx(i - r) * step]
    }
  }
}
