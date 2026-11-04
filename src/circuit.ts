import type { ParamValues } from './types'

// Printed circuit board pattern on a G × G node grid that wraps, so it tiles.
//
// Generation happens once per render: chips are placed first, then traces
// walk from chip pins and random nodes. Traces run straight, bend at 45° or
// 90°, never cross and never share a node. Each pixel then looks up the
// nearby nodes and takes the highest feature.

// Feature heights before the map is stretched to 0..1.
const H_FILL = 0.3
const H_TRACE = 0.5
const H_PAD = 0.6
const H_CHIP = 1
const H_HOLE = -0.2

// Eight directions in 45° steps. 0..3 are "forward", stored on the start node.
const DX = [1, 1, 0, -1, -1, -1, 0, 1]
const DY = [0, 1, 1, 1, 0, -1, -1, -1]

const PAD = 1
const VIA = 2
const PIN = 3

interface Chip {
  x: number
  y: number
  w: number
  h: number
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

function design(G: number, p: ParamValues, seed: number) {
  const rand = mulberry32(seed * 7919 + 3)
  const mod = (a: number) => ((a % G) + G) % G
  const at = (i: number, j: number) => mod(j) * G + mod(i)
  const occ = new Uint8Array(G * G)
  const mask = new Uint8Array(G * G)
  const pad = new Uint8Array(G * G)
  /** For pins: direction from the pin towards its chip. */
  const pinDir = new Uint8Array(G * G)
  const chipAt = new Int16Array(G * G).fill(-1)
  const chips: Chip[] = []
  const starts: { i: number; j: number; k: number }[] = []

  // ---- chips ----
  const wantChips = Math.round(Number(p.chips) * (G * G) / 110)
  for (let attempt = 0; attempt < wantChips * 20 && chips.length < wantChips; attempt++) {
    const wide = rand() < 0.5
    const w = wide ? 3 + Math.floor(rand() * 5) : 2 + Math.floor(rand() * 3)
    const h = wide ? 2 + Math.floor(rand() * 2) : 3 + Math.floor(rand() * 4)
    if (w + 2 >= G || h + 2 >= G) continue
    const x = Math.floor(rand() * G)
    const y = Math.floor(rand() * G)
    let free = true
    for (let j = y - 2; j <= y + h + 1 && free; j++) for (let i = x - 1; i <= x + w; i++) if (occ[at(i, j)]) free = false
    if (!free) continue
    const id = chips.length
    chips.push({ x, y, w, h })
    for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) occ[at(i, j)] = 1
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) chipAt[at(i, j)] = id
    // Pins along the longer sides, one per node.
    // Start directions point away from the chip. pinDir points back at it.
    const pin = (i: number, j: number, out: number) => {
      pad[at(i, j)] = PIN
      pinDir[at(i, j)] = (out + 4) % 8
      starts.push({ i, j, k: out })
    }
    if (w >= h) {
      for (let i = x; i < x + w; i++) {
        pin(i, y - 1, 6)
        pin(i, y + h, 2)
      }
    } else {
      for (let j = y; j < y + h; j++) {
        pin(x - 1, j, 4)
        pin(x + w, j, 0)
      }
    }
  }

  // ---- traces ----
  const has = (i: number, j: number, k: number) =>
    k < 4 ? (mask[at(i, j)] >> k) & 1 : (mask[at(i + DX[k], j + DY[k])] >> (k - 4)) & 1
  const link = (i: number, j: number, k: number) => {
    if (k < 4) mask[at(i, j)] |= 1 << k
    else mask[at(i + DX[k], j + DY[k])] |= 1 << (k - 4)
  }
  const crosses = (i: number, j: number, k: number) => {
    if (k % 2 === 0) return false
    // The other diagonal of the same square runs from (i+dx, j) to (i, j+dy).
    const ax = i + DX[k]
    const ay = j
    const back = DX[k] > 0 ? (DY[k] > 0 ? 3 : 5) : DY[k] > 0 ? 1 : 7
    return has(ax, ay, back) === 1
  }

  const diag = Number(p.diagonal)
  const padChance = Number(p.pads)
  const endPad = (i: number, j: number) => {
    if (pad[at(i, j)] || rand() >= padChance) return
    pad[at(i, j)] = rand() < 0.35 ? VIA : PAD
  }

  const walk = (si: number, sj: number, k0: number, fromPin: boolean) => {
    let i = si
    let j = sj
    let k = k0
    const len = 4 + Math.floor(rand() * G * 0.6)
    occ[at(i, j)] = 1
    let steps = 0
    for (let s = 0; s < len; s++) {
      const straight = fromPin && s < 2
      const opts: [number, number][] = straight
        ? [[k, 1]]
        : k % 2 === 1
          ? [[k, 2], [(k + 1) % 8, 3], [(k + 7) % 8, 3]]
          : [[k, 6], [(k + 1) % 8, diag * 3], [(k + 7) % 8, diag * 3], [(k + 2) % 8, (1 - diag) * 1.2], [(k + 6) % 8, (1 - diag) * 1.2]]
      let moved = false
      while (opts.length) {
        const total = opts.reduce((a, o) => a + o[1], 0)
        let r = rand() * total
        let n = 0
        while (n < opts.length - 1 && (r -= opts[n][1]) > 0) n++
        const nk = opts[n][0]
        opts.splice(n, 1)
        const ni = i + DX[nk]
        const nj = j + DY[nk]
        if (occ[at(ni, nj)] || crosses(i, j, nk)) continue
        link(i, j, nk)
        occ[at(ni, nj)] = 1
        i = ni
        j = nj
        k = nk
        moved = true
        steps++
        break
      }
      if (!moved) break
    }
    if (steps === 0) return
    if (!fromPin) endPad(si, sj)
    endPad(i, j)
  }

  for (let n = starts.length - 1; n > 0; n--) {
    const m = Math.floor(rand() * (n + 1))
    ;[starts[n], starts[m]] = [starts[m], starts[n]]
  }
  for (const s of starts) if (rand() < 0.8) walk(s.i, s.j, s.k, true)

  const wantTraces = Math.round(Number(p.density) * (G * G) / 9)
  for (let t = 0; t < wantTraces; t++) {
    const i = Math.floor(rand() * G)
    const j = Math.floor(rand() * G)
    if (occ[at(i, j)]) continue
    const k = rand() < 0.8 ? Math.floor(rand() * 4) * 2 : Math.floor(rand() * 4) * 2 + 1
    walk(i, j, k, false)
  }

  return { mask, pad, pinDir, chipAt, chips }
}

/** Signed distance to a rounded box centred on the origin. */
function sdBox(x: number, y: number, hx: number, hy: number, r: number): number {
  const qx = Math.abs(x) - hx + r
  const qy = Math.abs(y) - hy + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/** 1 inside, 0 outside, with a smooth ramp of width b inside the edge. */
function ramp(s: number, b: number): number {
  if (s >= 0) return 0
  const t = -s / b
  if (t >= 1) return 1
  return t * t * (3 - 2 * t)
}

export function circuitFn(p: ParamValues, seed: number): (u: number, v: number) => number {
  const G = Math.max(4, Math.round(Number(p.grid)))
  const { mask, pad, pinDir, chipAt, chips } = design(G, p, seed)
  const w = Number(p.width) * 0.5
  const bevel = Math.max(0.03, Number(p.bevel) * w * 1.6)
  const padR = Math.min(0.46, w * 2 + 0.06)
  const pinHalf = Math.min(0.42, w * 1.6 + 0.05)
  const legHalf = Math.min(0.3, w * 0.9 + 0.02)
  const fill = Number(p.fill)
  const clearance = w + 0.12
  const mod = (a: number) => ((a % G) + G) % G

  // Copper pour: a grid of blocks, each on or off. Edges between an on block
  // and an off one get the same bevel as traces.
  const NB = Math.max(2, Math.round(G / 4))
  const nodesPerBlock = G / NB
  const frand = mulberry32(seed * 104729 + 11)
  const blocks = new Uint8Array(NB * NB)
  for (let n = 0; n < blocks.length; n++) blocks[n] = frand() < fill ? 1 : 0
  const block = (bx: number, by: number) => blocks[(((by % NB) + NB) % NB) * NB + (((bx % NB) + NB) % NB)]
  const fillMask = (u: number, v: number) => {
    const x = u * NB
    const y = v * NB
    const bx = Math.floor(x)
    const by = Math.floor(y)
    if (!block(bx, by)) return 0
    const fx = x - bx
    const fy = y - by
    let d = 1e9
    if (!block(bx - 1, by)) d = Math.min(d, fx)
    if (!block(bx + 1, by)) d = Math.min(d, 1 - fx)
    if (!block(bx, by - 1)) d = Math.min(d, fy)
    if (!block(bx, by + 1)) d = Math.min(d, 1 - fy)
    return ramp(-d * nodesPerBlock + 0.15, bevel)
  }

  return (u, v) => {
    const px = u * G - 0.5
    const py = v * G - 0.5
    const fx = Math.floor(px)
    const fy = Math.floor(py)
    let h = 0
    let minS = 1e9

    // Traces. A segment starts at most √2 + width from the pixel.
    for (let j = fy - 1; j <= fy + 2; j++) {
      const row = mod(j) * G
      for (let i = fx - 1; i <= fx + 2; i++) {
        const m = mask[row + mod(i)]
        if (!m) continue
        for (let k = 0; k < 4; k++) {
          if (!((m >> k) & 1)) continue
          const ex = DX[k]
          const ey = DY[k]
          const ax = px - i
          const ay = py - j
          const t = Math.min(1, Math.max(0, (ax * ex + ay * ey) / (ex * ex + ey * ey)))
          const s = Math.hypot(ax - ex * t, ay - ey * t) - w
          if (s < minS) minS = s
          if (s < 0) {
            const r = H_TRACE * ramp(s, bevel)
            if (r > h) h = r
          }
        }
      }
    }

    // Pads, vias and pins on the nine nearest nodes.
    const ni = Math.round(px)
    const nj = Math.round(py)
    let holeS = 1
    for (let j = nj - 1; j <= nj + 1; j++) {
      for (let i = ni - 1; i <= ni + 1; i++) {
        const idx = mod(j) * G + mod(i)
        const type = pad[idx]
        if (!type) continue
        const dx = px - i
        const dy = py - j
        let s = type === PIN ? sdBox(dx, dy, pinHalf, pinHalf, 0.06) : Math.hypot(dx, dy) - padR
        if (type === PIN) {
          // Leg from the pad to the chip body.
          const k = pinDir[idx]
          const ox = DX[k] * 0.5
          const oy = DY[k] * 0.5
          const leg = DX[k] !== 0 ? sdBox(dx - ox, dy, 0.5, legHalf, 0.02) : sdBox(dx, dy - oy, legHalf, 0.5, 0.02)
          s = Math.min(s, leg)
        }
        if (s < minS) minS = s
        if (s < 0) {
          const r = H_PAD * ramp(s, bevel)
          if (r > h) h = r
        }
        if (type === VIA) holeS = Math.min(holeS, Math.hypot(dx, dy) - padR * 0.42)
      }
    }

    // Chip body under the nearest node.
    const cid = chipAt[mod(nj) * G + mod(ni)]
    if (cid >= 0) {
      const c = chips[cid]
      let lx = px - c.x
      let ly = py - c.y
      lx -= G * Math.floor((lx + 1) / G)
      ly -= G * Math.floor((ly + 1) / G)
      const hx = (c.w - 1) / 2 + 0.42
      const hy = (c.h - 1) / 2 + 0.42
      const cx = lx - (c.w - 1) / 2
      const cy = ly - (c.h - 1) / 2
      const s = sdBox(cx, cy, hx, hy, 0.1)
      if (s < minS) minS = s
      let r = H_CHIP * ramp(s, 0.14)
      // Pin-1 dot near a corner.
      const dot = Math.hypot(cx + hx - 0.45, cy + hy - 0.45) - 0.16
      r -= 0.15 * ramp(dot, 0.06)
      if (r > h) h = r
    }

    if (fill > 0 && minS > clearance) {
      const r = H_FILL * fillMask(u, v) * ramp(clearance - minS, bevel)
      if (r > h) h = r
    }

    if (holeS < 0) {
      const t = ramp(holeS, 0.05)
      h = h + (H_HOLE - h) * t
    }
    // Fixed range, so each feature keeps the same grey level on every board.
    // That lets a stepped colour palette pick out board, copper, pads and chips.
    return (h - H_HOLE) / (H_CHIP - H_HOLE)
  }
}
