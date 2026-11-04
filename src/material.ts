import { gaussBlur } from './pipeline'

// Extra maps derived from height. Every distance is a fraction of the map
// width, so a 512 px preview matches a 4096 px export.

export interface MaterialOptions {
  /** Relief depth as a fraction of the width. Shared with the normal map. */
  depth: number
  /** AO search radius, fraction of the width. */
  aoRadius: number
  aoStrength: number
  /** Curvature blur, fraction of the width. */
  curvScale: number
  curvStrength: number
  roughBase: number
  /** Positive: cavities rougher than edges. Negative: the reverse. */
  roughVary: number
  wrap: boolean
}

const DIRS = 8
const STEPS = 6

/** Rows of padding an AO band needs above and below. */
export function aoMargin(n: number, o: MaterialOptions): number {
  return Math.ceil(o.aoRadius * n) + 1
}

/**
 * Copies rows y0..y1 plus `margin` rows on each side. Rows past the edge wrap
 * for tiling maps and repeat the edge row otherwise.
 */
export function paddedBand(h: Float32Array, n: number, y0: number, y1: number, margin: number, wrap: boolean): Float32Array {
  const rows = y1 - y0 + margin * 2
  const out = new Float32Array(rows * n)
  for (let r = 0; r < rows; r++) {
    let y = y0 - margin + r
    y = wrap ? ((y % n) + n) % n : Math.min(n - 1, Math.max(0, y))
    out.set(h.subarray(y * n, (y + 1) * n), r * n)
  }
  return out
}

/**
 * Horizon-based ambient occlusion over one padded band. For each pixel it
 * walks 8 directions and finds the steepest rise. Returns the inner rows.
 */
export function aoBand(band: Float32Array, n: number, margin: number, rows: number, o: MaterialOptions): Float32Array {
  const out = new Float32Array(rows * n)
  const radius = Math.max(1, o.aoRadius * n)
  const scale = o.depth * n // height in pixels
  const dx = new Float32Array(DIRS * STEPS)
  const dy = new Float32Array(DIRS * STEPS)
  const dist = new Float32Array(STEPS)
  for (let s = 0; s < STEPS; s++) dist[s] = radius * Math.pow((s + 1) / STEPS, 1.5)
  for (let d = 0; d < DIRS; d++) {
    const a = (d / DIRS) * Math.PI * 2 + 0.3
    for (let s = 0; s < STEPS; s++) {
      dx[d * STEPS + s] = Math.round(Math.cos(a) * dist[s])
      dy[d * STEPS + s] = Math.round(Math.sin(a) * dist[s])
    }
  }
  const col = o.wrap
    ? (x: number) => ((x % n) + n) % n
    : (x: number) => (x < 0 ? 0 : x >= n ? n - 1 : x)
  for (let r = 0; r < rows; r++) {
    const by = r + margin
    for (let x = 0; x < n; x++) {
      const h0 = band[by * n + x] * scale
      let occ = 0
      for (let d = 0; d < DIRS; d++) {
        let best = 0
        for (let s = 0; s < STEPS; s++) {
          const k = d * STEPS + s
          const sy = by + dy[k]
          const hs = band[sy * n + col(x + dx[k])] * scale
          const slope = (hs - h0) / dist[s]
          if (slope > best) best = slope
        }
        occ += best / Math.sqrt(1 + best * best)
      }
      const v = 1 - (o.aoStrength * occ) / DIRS
      out[r * n + x] = v < 0 ? 0 : v
    }
  }
  return out
}

export function aoMap(h: Float32Array, n: number, o: MaterialOptions): Float32Array {
  const m = aoMargin(n, o)
  return aoBand(paddedBand(h, n, 0, n, m, o.wrap), n, m, n, o)
}

/** 0.5 is flat. Brighter is convex (ridges, edges). Darker is concave (cavities). */
export function curvatureMap(h: Float32Array, n: number, o: MaterialOptions): Float32Array {
  const sigma = o.curvScale * n
  const b = gaussBlur(h, n, sigma, o.wrap)
  const out = new Float32Array(n * n)
  // The Laplacian of a blurred map falls with sigma², so multiply it back.
  const s = Math.max(1, sigma)
  const k = o.curvStrength * o.depth * n * s * 0.5
  const idx = o.wrap
    ? (i: number) => ((i % n) + n) % n
    : (i: number) => (i < 0 ? 0 : i >= n ? n - 1 : i)
  for (let y = 0; y < n; y++) {
    const ym = idx(y - 1) * n
    const yp = idx(y + 1) * n
    const y0 = y * n
    for (let x = 0; x < n; x++) {
      const lap = b[ym + x] + b[yp + x] + b[y0 + idx(x - 1)] + b[y0 + idx(x + 1)] - 4 * b[y0 + x]
      const v = 0.5 - lap * k
      out[y0 + x] = v < 0 ? 0 : v > 1 ? 1 : v
    }
  }
  return out
}

export function roughnessMap(curv: Float32Array, o: MaterialOptions): Float32Array {
  const out = new Float32Array(curv.length)
  for (let i = 0; i < curv.length; i++) {
    const v = o.roughBase + o.roughVary * (0.5 - curv[i]) * 2
    out[i] = v < 0 ? 0 : v > 1 ? 1 : v
  }
  return out
}
