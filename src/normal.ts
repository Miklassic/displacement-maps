// Tangent-space normals from a height map, one row at a time, so a 4096 px
// export never holds a full float RGB copy in memory.

export interface NormalOptions {
  /** Relief depth as a fraction of the map width. Matches the 3D preview's Height. */
  depth: number
  /** Wrap at the edges. Use for maps that tile. */
  wrap: boolean
  /** DirectX convention: green points down. */
  flipY: boolean
}

/** Writes row `y` as RGB values in 0..1 into `out` (length size × 3). */
export function normalRow(h: Float32Array, n: number, y: number, o: NormalOptions, out: Float32Array) {
  // A Sobel kernel sums to 8 × the slope per pixel. Multiply by n for slope per
  // map width, then by depth for the real relief.
  const k = (o.depth * n) / 8
  const idx = o.wrap ? (i: number) => (i + n) % n : (i: number) => (i < 0 ? 0 : i >= n ? n - 1 : i)
  const ym = idx(y - 1) * n
  const y0 = y * n
  const yp = idx(y + 1) * n
  for (let x = 0; x < n; x++) {
    const xm = idx(x - 1)
    const xp = idx(x + 1)
    const gx = h[ym + xp] + 2 * h[y0 + xp] + h[yp + xp] - (h[ym + xm] + 2 * h[y0 + xm] + h[yp + xm])
    const gDown = h[yp + xm] + 2 * h[yp + x] + h[yp + xp] - (h[ym + xm] + 2 * h[ym + x] + h[ym + xp])
    const nx = -gx * k
    // Rows run downwards, so a rise towards the top of the image gives gDown < 0.
    const ny = o.flipY ? -gDown * k : gDown * k
    const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1)
    out[x * 3] = nx * inv * 0.5 + 0.5
    out[x * 3 + 1] = ny * inv * 0.5 + 0.5
    out[x * 3 + 2] = inv * 0.5 + 0.5
  }
}
