export type CurvePoint = [number, number]

export const IDENTITY_CURVE: CurvePoint[] = [
  [0, 0],
  [1, 1],
]

export function isIdentity(points: CurvePoint[]): boolean {
  return points.length === 2 && points[0][1] === 0 && points[1][1] === 1
}

/**
 * Monotone cubic interpolation (Fritsch and Carlson). The curve never
 * overshoots between points, so a flat stretch stays flat.
 */
export function curveLut(points: CurvePoint[], size = 1024): Float32Array {
  const p = [...points].sort((a, b) => a[0] - b[0])
  const n = p.length
  const xs = p.map((q) => q[0])
  const ys = p.map((q) => q[1])
  const d: number[] = []
  for (let k = 0; k < n - 1; k++) d.push((ys[k + 1] - ys[k]) / Math.max(1e-6, xs[k + 1] - xs[k]))
  const m: number[] = new Array(n)
  m[0] = d[0]
  m[n - 1] = d[n - 2]
  for (let k = 1; k < n - 1; k++) m[k] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) / 2
  for (let k = 0; k < n - 1; k++) {
    if (d[k] === 0) {
      m[k] = 0
      m[k + 1] = 0
      continue
    }
    const a = m[k] / d[k]
    const b = m[k + 1] / d[k]
    const s = a * a + b * b
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[k] = t * a * d[k]
      m[k + 1] = t * b * d[k]
    }
  }

  const lut = new Float32Array(size)
  let k = 0
  for (let i = 0; i < size; i++) {
    const x = i / (size - 1)
    while (k < n - 2 && x > xs[k + 1]) k++
    const h = Math.max(1e-6, xs[k + 1] - xs[k])
    const t = Math.min(1, Math.max(0, (x - xs[k]) / h))
    const t2 = t * t
    const t3 = t2 * t
    const y =
      (2 * t3 - 3 * t2 + 1) * ys[k] +
      (t3 - 2 * t2 + t) * h * m[k] +
      (-2 * t3 + 3 * t2) * ys[k + 1] +
      (t3 - t2) * h * m[k + 1]
    lut[i] = Math.min(1, Math.max(0, y))
  }
  return lut
}

/**
 * Curve editor on a canvas. Drag a point to move it. Click empty space to add
 * a point. Double-click a middle point to remove it.
 */
export function curveEditor(get: () => CurvePoint[], set: (p: CurvePoint[]) => void): {
  element: HTMLElement
  redraw: () => void
} {
  const wrap = document.createElement('div')
  wrap.className = 'curve'
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Height curve. Drag points, click to add, double-click to remove.')
  wrap.append(canvas)
  const ctx = canvas.getContext('2d')!
  const PAD = 8
  let dragging = -1

  const box = () => {
    const r = canvas.getBoundingClientRect()
    return { w: r.width - PAD * 2, h: r.height - PAD * 2, left: r.left, top: r.top }
  }
  const toScreen = (q: CurvePoint) => {
    const b = box()
    return [PAD + q[0] * b.w, PAD + (1 - q[1]) * b.h]
  }
  const fromEvent = (e: PointerEvent): CurvePoint => {
    const b = box()
    const x = (e.clientX - b.left - PAD) / b.w
    const y = 1 - (e.clientY - b.top - PAD) / b.h
    return [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]
  }
  const hit = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    const pts = get()
    for (let i = 0; i < pts.length; i++) {
      const [sx, sy] = toScreen(pts[i])
      if (Math.hypot(sx - (e.clientX - r.left), sy - (e.clientY - r.top)) < 9) return i
    }
    return -1
  }

  canvas.addEventListener('pointerdown', (e) => {
    let i = hit(e)
    if (i < 0) {
      const q = fromEvent(e)
      const pts = [...get(), q].sort((a, b) => a[0] - b[0])
      i = pts.indexOf(q)
      set(pts)
    }
    dragging = i
    canvas.setPointerCapture(e.pointerId)
    redraw()
  })
  canvas.addEventListener('pointermove', (e) => {
    canvas.style.cursor = hit(e) >= 0 || dragging >= 0 ? 'grab' : 'crosshair'
    if (dragging < 0) return
    const pts = get().map((q) => [...q] as CurvePoint)
    const q = fromEvent(e)
    const last = pts.length - 1
    // End points keep their x. Middle points stay between their neighbours.
    if (dragging === 0) q[0] = 0
    else if (dragging === last) q[0] = 1
    else q[0] = Math.min(pts[dragging + 1][0] - 0.01, Math.max(pts[dragging - 1][0] + 0.01, q[0]))
    pts[dragging] = q
    set(pts)
    redraw()
  })
  const stop = () => {
    dragging = -1
  }
  canvas.addEventListener('pointerup', stop)
  canvas.addEventListener('pointercancel', stop)
  canvas.addEventListener('dblclick', (e) => {
    const i = hit(e as PointerEvent)
    const pts = get()
    if (i > 0 && i < pts.length - 1) {
      set(pts.filter((_, k) => k !== i))
      redraw()
    }
  })

  function redraw() {
    const dpr = window.devicePixelRatio || 1
    const r = canvas.getBoundingClientRect()
    if (!r.width) return
    canvas.width = Math.round(r.width * dpr)
    canvas.height = Math.round(r.height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const w = r.width - PAD * 2
    const h = r.height - PAD * 2
    ctx.clearRect(0, 0, r.width, r.height)
    ctx.strokeStyle = '#2e2e33'
    ctx.lineWidth = 1
    for (let i = 0; i <= 4; i++) {
      const gx = PAD + (i / 4) * w
      const gy = PAD + (i / 4) * h
      ctx.beginPath()
      ctx.moveTo(gx, PAD)
      ctx.lineTo(gx, PAD + h)
      ctx.moveTo(PAD, gy)
      ctx.lineTo(PAD + w, gy)
      ctx.stroke()
    }
    ctx.strokeStyle = '#45454c'
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(PAD, PAD + h)
    ctx.lineTo(PAD + w, PAD)
    ctx.stroke()
    ctx.setLineDash([])

    const lut = curveLut(get(), 256)
    ctx.strokeStyle = '#ececee'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 0; i < 256; i++) {
      const x = PAD + (i / 255) * w
      const y = PAD + (1 - lut[i]) * h
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    for (const q of get()) {
      const [sx, sy] = toScreen(q)
      ctx.fillStyle = '#18181b'
      ctx.strokeStyle = '#ececee'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
  }

  new ResizeObserver(redraw).observe(canvas)
  return { element: wrap, redraw }
}
