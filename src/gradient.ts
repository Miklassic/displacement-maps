import { colorLut, rgbToHex, type ColorStop } from './color'

/**
 * Gradient bar with draggable stops. Click the bar to add a stop. Drag a stop
 * to move it. Double-click a stop, or use Remove, to delete it. The colour
 * field edits the selected stop.
 */
export function gradientEditor(opts: {
  get: () => { stops: ColorStop[]; mode: 'smooth' | 'steps' }
  set: (stops: ColorStop[]) => void
}): { element: HTMLElement; redraw: () => void } {
  const wrap = document.createElement('div')
  wrap.className = 'gradient'
  const bar = document.createElement('div')
  bar.className = 'gradient-bar'
  bar.title = 'Click to add a color stop'
  const track = document.createElement('div')
  track.className = 'gradient-track'
  const tools = document.createElement('div')
  tools.className = 'gradient-tools'
  const picker = document.createElement('input')
  picker.type = 'color'
  picker.setAttribute('aria-label', 'Color of the selected stop')
  const posLabel = document.createElement('span')
  posLabel.className = 'hint'
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'link'
  remove.textContent = 'Remove stop'
  tools.append(picker, posLabel, remove)
  wrap.append(bar, track, tools)

  let selected = 0

  const stopsCopy = () => opts.get().stops.map((s) => [...s] as ColorStop)

  const select = (i: number) => {
    selected = i
    redraw()
  }

  bar.addEventListener('pointerdown', (e) => {
    const r = bar.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const { mode } = opts.get()
    const lut = colorLut(opts.get().stops, mode)
    const k = Math.round(x * 1023) * 3
    const stops = stopsCopy()
    stops.push([Number(x.toFixed(3)), rgbToHex(lut[k], lut[k + 1], lut[k + 2])])
    stops.sort((a, b) => a[0] - b[0])
    selected = stops.findIndex((s) => s[0] === Number(x.toFixed(3)))
    opts.set(stops)
    redraw()
  })

  picker.addEventListener('input', () => {
    const stops = stopsCopy()
    if (!stops[selected]) return
    stops[selected][1] = picker.value
    opts.set(stops)
    redraw()
  })

  const removeStop = (i: number) => {
    const stops = stopsCopy()
    if (stops.length <= 2) return
    stops.splice(i, 1)
    selected = Math.min(selected, stops.length - 1)
    opts.set(stops)
    redraw()
  }
  remove.addEventListener('click', () => removeStop(selected))

  function redraw() {
    const { stops } = opts.get()
    redrawBar()
    track.replaceChildren()
    selected = Math.min(selected, stops.length - 1)
    stops.forEach(([p, c], i) => {
      const h = document.createElement('button')
      h.type = 'button'
      h.className = 'gradient-stop'
      h.style.left = `${p * 100}%`
      h.style.setProperty('--c', c)
      h.setAttribute('aria-label', `Color stop at ${Math.round(p * 100)}%`)
      h.setAttribute('aria-pressed', String(i === selected))
      h.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        select(i)
        const r = track.getBoundingClientRect()
        h.setPointerCapture(e.pointerId)
        const move = (ev: PointerEvent) => {
          const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width))
          const s = stopsCopy()
          s[i][0] = Number(x.toFixed(3))
          opts.set(s)
          h.style.left = `${x * 100}%`
          posLabel.textContent = `${Math.round(x * 100)}% height`
          redrawBar()
        }
        const up = () => {
          h.removeEventListener('pointermove', move)
          h.removeEventListener('pointerup', up)
          redraw()
        }
        h.addEventListener('pointermove', move)
        h.addEventListener('pointerup', up)
      })
      h.addEventListener('dblclick', () => removeStop(i))
      track.append(h)
    })
    const cur = stops[selected]
    if (cur) {
      picker.value = cur[1]
      posLabel.textContent = `${Math.round(cur[0] * 100)}% height`
    }
    remove.disabled = stops.length <= 2
  }

  // Bar only, so a drag doesn't rebuild the handle it is moving.
  function redrawBar() {
    const { stops, mode } = opts.get()
    const sorted = [...stops].sort((a, b) => a[0] - b[0])
    const parts: string[] = []
    sorted.forEach(([p, c], i) => {
      const pct = (p * 100).toFixed(2)
      if (mode === 'steps') {
        const next = sorted[i + 1] ? (sorted[i + 1][0] * 100).toFixed(2) : '100'
        parts.push(`${c} ${i === 0 ? 0 : pct}%`, `${c} ${next}%`)
      } else {
        parts.push(`${c} ${pct}%`)
      }
    })
    bar.style.background = `linear-gradient(to right, ${parts.join(', ')})`
  }

  redraw()
  return { element: wrap, redraw }
}
