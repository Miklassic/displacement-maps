// Base colour (albedo) from height, darkened in cavities and lightened on
// edges. Colours are sRGB, as 3D apps expect for base colour textures.

export type ColorStop = [number, string]

export interface ColorSettings {
  /** Position 0..1 in height, colour as #rrggbb. */
  stops: ColorStop[]
  /** Smooth blends between stops. Steps holds each colour until the next stop. */
  mode: 'smooth' | 'steps'
  /** How much AO darkens the colour, 0..1. */
  cavity: number
  /** How much curvature lightens edges and darkens creases, 0..1. */
  edges: number
  /** Show the colour in the 3D preview. */
  show3d: boolean
  /** Palette name, or 'Custom' after editing. */
  palette: string
}

export const PALETTES: Record<string, { stops: ColorStop[]; mode: 'smooth' | 'steps' }> = {
  Clay: { mode: 'smooth', stops: [[0, '#c9c6c0'], [1, '#c9c6c0']] },
  Greyscale: { mode: 'smooth', stops: [[0, '#000000'], [1, '#ffffff']] },
  Alpine: {
    mode: 'smooth',
    stops: [[0, '#2f3b23'], [0.16, '#4e5b31'], [0.3, '#6b6352'], [0.5, '#8d877d'], [0.66, '#e8ecef'], [1, '#ffffff']],
  },
  Island: {
    mode: 'smooth',
    stops: [[0, '#1d4e6b'], [0.12, '#2f7f9c'], [0.17, '#d8c48f'], [0.24, '#5f8a3a'], [0.55, '#3f5f2a'], [0.75, '#7a6f60'], [1, '#e9e9e6']],
  },
  Desert: { mode: 'smooth', stops: [[0, '#a8673a'], [0.5, '#d89b5b'], [1, '#f2d3a0']] },
  Canyon: {
    mode: 'steps',
    stops: [[0, '#6e3b24'], [0.18, '#a2572f'], [0.33, '#c97a45'], [0.48, '#e0a66b'], [0.62, '#b8693a'], [0.78, '#d9b48a'], [0.9, '#f0dcc0']],
  },
  'Circuit board': {
    mode: 'steps',
    stops: [[0, '#0d0d0d'], [0.1, '#0f5a2c'], [0.3, '#17763c'], [0.5, '#c8843f'], [0.625, '#e0bf62'], [0.8, '#1b1b1e']],
  },
  Stone: { mode: 'smooth', stops: [[0, '#3d3a36'], [0.5, '#7d776e'], [1, '#b5aea2']] },
  Mud: { mode: 'smooth', stops: [[0, '#2e2117'], [0.3, '#5b4330'], [1, '#8a6d50']] },
  Wood: { mode: 'smooth', stops: [[0, '#3a2414'], [0.4, '#7a4a26'], [0.8, '#a8703f'], [1, '#c48a52']] },
  Steel: { mode: 'smooth', stops: [[0, '#3c3f44'], [0.6, '#8b9098'], [1, '#c9ced6']] },
  Rust: { mode: 'smooth', stops: [[0, '#3b2416'], [0.4, '#7a3e1d'], [0.7, '#a0562a'], [1, '#8a8e92']] },
  Lava: { mode: 'smooth', stops: [[0, '#ffcf3a'], [0.12, '#ff6a00'], [0.28, '#8a1c05'], [0.42, '#1c1210'], [1, '#3a302c']] },
  'Sci-fi': { mode: 'smooth', stops: [[0, '#1e2228'], [0.5, '#5c6470'], [0.92, '#9aa3ad'], [1, '#47d7ff']] },
}

export function paletteColor(name: string, over: Partial<ColorSettings> = {}): ColorSettings {
  const p = PALETTES[name] ?? PALETTES.Clay
  return {
    stops: p.stops.map((s) => [...s] as ColorStop),
    mode: p.mode,
    cavity: 0.5,
    edges: 0.2,
    show3d: true,
    palette: name in PALETTES ? name : 'Clay',
    ...over,
  }
}

export function defaultColor(): ColorSettings {
  return paletteColor('Clay')
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

const LUT_SIZE = 1024

/** RGB triples for heights 0..1. */
export function colorLut(stops: ColorStop[], mode: 'smooth' | 'steps'): Float32Array {
  const s = [...stops].sort((a, b) => a[0] - b[0]).map(([p, c]) => [p, ...hexToRgb(c)] as [number, number, number, number])
  const lut = new Float32Array(LUT_SIZE * 3)
  let k = 0
  for (let i = 0; i < LUT_SIZE; i++) {
    const x = i / (LUT_SIZE - 1)
    while (k < s.length - 1 && x >= s[k + 1][0]) k++
    let r: number
    let g: number
    let b: number
    if (x <= s[0][0] || s.length === 1) {
      ;[, r, g, b] = s[0]
    } else if (mode === 'steps' || k === s.length - 1) {
      ;[, r, g, b] = s[k]
    } else {
      const a = s[k]
      const c = s[k + 1]
      const t = (x - a[0]) / Math.max(1e-6, c[0] - a[0])
      r = a[1] + (c[1] - a[1]) * t
      g = a[2] + (c[2] - a[2]) * t
      b = a[3] + (c[3] - a[3]) * t
    }
    lut[i * 3] = r
    lut[i * 3 + 1] = g
    lut[i * 3 + 2] = b
  }
  return lut
}

/** Writes row y as RGB 0..1 into `out` (length n × 3). */
export function colorRow(
  h: Float32Array,
  ao: Float32Array | null,
  curv: Float32Array | null,
  n: number,
  y: number,
  lut: Float32Array,
  c: ColorSettings,
  out: Float32Array,
) {
  const last = LUT_SIZE - 1
  for (let x = 0; x < n; x++) {
    const i = y * n + x
    const v = h[i]
    const k = Math.round((v < 0 ? 0 : v > 1 ? 1 : v) * last) * 3
    let shade = 1
    if (ao && c.cavity > 0) shade *= 1 - c.cavity * (1 - ao[i])
    const lift = curv && c.edges > 0 ? (curv[i] - 0.5) * c.edges : 0
    for (let ch = 0; ch < 3; ch++) {
      let col = lut[k + ch] * shade
      // Edges blend towards white, creases towards black.
      col = lift > 0 ? col + (1 - col) * lift : col * (1 + lift)
      out[x * 3 + ch] = col < 0 ? 0 : col > 1 ? 1 : col
    }
  }
}
