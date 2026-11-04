import type { ParamValues } from './types'

// Terrain post-processing: flat valleys, then droplet-based hydraulic erosion.
//
// Erosion runs at min(size, 1024) px and its effect is scaled up onto larger
// maps. The preview simulates at 512 px. Exports above 512 px simulate again
// at higher detail, so individual gullies differ from the preview but the
// overall look matches.

const SIM_MAX = 1024

export function terrainPost(h: Float32Array, size: number, params: ParamValues, seed: number): void {
  const valleys = Number(params.valleys)
  if (valleys !== 1) for (let i = 0; i < h.length; i++) h[i] = Math.pow(h[i], valleys)

  const amount = Number(params.erosion)
  if (amount <= 0) return
  const carve = Number(params.carve)
  const S = Math.min(size, SIM_MAX)
  if (S === size) {
    erode(h, S, amount, carve, seed)
    return
  }
  const low = downsample(h, size, S)
  const before = low.slice()
  erode(low, S, amount, carve, seed)
  for (let i = 0; i < low.length; i++) low[i] -= before[i]
  addUpsampled(h, size, low, S)
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Hydraulic erosion after Hans Theobald Beyer's droplet model.
 * S must be a power of two. The map wraps, so it still tiles.
 */
function erode(map: Float32Array, S: number, amount: number, carve: number, seed: number) {
  const f = S / 512
  const mask = S - 1
  // Heights scale with resolution so the slope per step stays the same.
  for (let i = 0; i < map.length; i++) map[i] *= f

  const inertia = 0.05
  const capacityFactor = 4
  const minCapacity = 0.01
  const erodeSpeed = 0.6 * carve
  const depositSpeed = 0.3
  const evaporate = 0.012 / f
  const gravity = 4
  const lifetime = Math.round(30 * f)
  const radius = Math.max(1, Math.round(3 * f))

  const bx: number[] = []
  const by: number[] = []
  const bw: number[] = []
  let wsum = 0
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      const w = radius - Math.hypot(x, y)
      if (w <= 0) continue
      bx.push(x)
      by.push(y)
      bw.push(w)
      wsum += w
    }
  }
  for (let k = 0; k < bw.length; k++) bw[k] /= wsum
  const brushX = Int32Array.from(bx)
  const brushY = Int32Array.from(by)
  const brushW = Float32Array.from(bw)
  const brushN = brushW.length

  const rand = mulberry32(seed * 2654435761 + 17)
  const droplets = Math.round(amount * S * S * 0.8)

  for (let d = 0; d < droplets; d++) {
    let x = rand() * S
    let y = rand() * S
    let dx = 0
    let dy = 0
    let speed = 1
    let water = 1
    let sediment = 0

    for (let step = 0; step < lifetime; step++) {
      const ix = Math.floor(x)
      const iy = Math.floor(y)
      const fx = x - ix
      const fy = y - iy
      const r0 = (iy & mask) * S
      const r1 = ((iy + 1) & mask) * S
      const c0 = ix & mask
      const c1 = (ix + 1) & mask
      const i00 = r0 + c0
      const i10 = r0 + c1
      const i01 = r1 + c0
      const i11 = r1 + c1
      const h00 = map[i00]
      const h10 = map[i10]
      const h01 = map[i01]
      const h11 = map[i11]
      const gx = (h10 - h00) * (1 - fy) + (h11 - h01) * fy
      const gy = (h01 - h00) * (1 - fx) + (h11 - h10) * fx
      const height = h00 * (1 - fx) * (1 - fy) + h10 * fx * (1 - fy) + h01 * (1 - fx) * fy + h11 * fx * fy

      dx = dx * inertia - gx * (1 - inertia)
      dy = dy * inertia - gy * (1 - inertia)
      const len = Math.hypot(dx, dy)
      if (len < 1e-9) {
        const a = rand() * Math.PI * 2
        dx = Math.cos(a)
        dy = Math.sin(a)
      } else {
        dx /= len
        dy /= len
      }
      x += dx
      y += dy

      const jx = Math.floor(x)
      const jy = Math.floor(y)
      const gx2 = x - jx
      const gy2 = y - jy
      const s0 = (jy & mask) * S
      const s1 = ((jy + 1) & mask) * S
      const k0 = jx & mask
      const k1 = (jx + 1) & mask
      const newHeight =
        map[s0 + k0] * (1 - gx2) * (1 - gy2) +
        map[s0 + k1] * gx2 * (1 - gy2) +
        map[s1 + k0] * (1 - gx2) * gy2 +
        map[s1 + k1] * gx2 * gy2
      const dh = newHeight - height

      const capacity = Math.max(-dh * speed * water * capacityFactor, minCapacity)
      if (sediment > capacity || dh > 0) {
        // Uphill: fill the pit behind. Downhill and over capacity: drop the excess.
        const drop = dh > 0 ? Math.min(dh, sediment) : (sediment - capacity) * depositSpeed
        sediment -= drop
        map[i00] += drop * (1 - fx) * (1 - fy)
        map[i10] += drop * fx * (1 - fy)
        map[i01] += drop * (1 - fx) * fy
        map[i11] += drop * fx * fy
      } else {
        const take = Math.min((capacity - sediment) * erodeSpeed, -dh)
        for (let k = 0; k < brushN; k++) {
          const idx = ((iy + brushY[k]) & mask) * S + ((ix + brushX[k]) & mask)
          const want = take * brushW[k]
          const got = map[idx] < want ? map[idx] : want
          map[idx] -= got
          sediment += got
        }
      }

      speed = Math.sqrt(Math.max(0, speed * speed - dh * gravity))
      water *= 1 - evaporate
    }
  }

  const inv = 1 / f
  for (let i = 0; i < map.length; i++) map[i] *= inv
}

function downsample(src: Float32Array, n: number, S: number): Float32Array {
  const k = n / S
  const out = new Float32Array(S * S)
  const norm = 1 / (k * k)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let sum = 0
      for (let j = 0; j < k; j++) {
        const row = (y * k + j) * n + x * k
        for (let i = 0; i < k; i++) sum += src[row + i]
      }
      out[y * S + x] = sum * norm
    }
  }
  return out
}

/** Adds `delta` (S × S) to `dst` (n × n) with wrapped bilinear filtering. */
function addUpsampled(dst: Float32Array, n: number, delta: Float32Array, S: number) {
  const k = S / n
  const mask = S - 1
  for (let y = 0; y < n; y++) {
    const sy = (y + 0.5) * k - 0.5
    const y0 = Math.floor(sy)
    const fy = sy - y0
    const r0 = (y0 & mask) * S
    const r1 = ((y0 + 1) & mask) * S
    for (let x = 0; x < n; x++) {
      const sx = (x + 0.5) * k - 0.5
      const x0 = Math.floor(sx)
      const fx = sx - x0
      const c0 = x0 & mask
      const c1 = (x0 + 1) & mask
      const top = delta[r0 + c0] + (delta[r0 + c1] - delta[r0 + c0]) * fx
      const bottom = delta[r1 + c0] + (delta[r1 + c1] - delta[r1 + c0]) * fx
      dst[y * n + x] += top + (bottom - top) * fy
    }
  }
}
