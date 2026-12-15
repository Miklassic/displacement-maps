import {
  accessor,
  applyFrame,
  clampKeys,
  hasKey,
  isAnimated,
  keyFrames,
  moveKey,
  pathLabel,
  removeKey,
  removeTrack,
  setKey,
  trackColor,
} from './anim'
import { state } from './state'
import { icon, setAnimHooks } from './ui'

// Timeline, playback and the link between keyframes and on-screen sliders.

interface Deps {
  /** Show the current frame, from cache or by rendering it. */
  showFrame: () => void
  /** Resolves when the preview has rendered the latest request. */
  idle: () => Promise<void>
  setStrength: (v: number) => void
  setStatus: (text: string) => void
  /** Keys or frame count changed: refresh anything that depends on them. */
  keysChanged: () => void
}

interface Ctl {
  el: HTMLElement
  setValue: (v: number) => void
  refresh: () => void
}

let deps: Deps
const registry = new Map<string, Set<Ctl>>()
let host: HTMLElement
let playing = false
/** The key last clicked in the timeline. Delete removes it. */
let selected: { path: string; frame: number } | null = null

function controls(): [string, Ctl][] {
  const out: [string, Ctl][] = []
  for (const [path, set] of registry) {
    for (const c of set) {
      if (c.el.isConnected) out.push([path, c])
      else set.delete(c)
    }
  }
  return out
}

function refreshDiamonds() {
  for (const [, c] of controls()) c.refresh()
}

function keysChanged() {
  refreshDiamonds()
  renderTimeline()
  deps.keysChanged()
}

export function initAnimation(el: HTMLElement, d: Deps) {
  host = el
  deps = d
  setAnimHooks({
    status: (path) => (hasKey(path) ? 'key' : isAnimated(path) ? 'track' : 'none'),
    color: trackColor,
    toggle: (path, value, range) => {
      if (hasKey(path)) removeKey(path)
      else setKey(path, value, range)
      keysChanged()
    },
    // Editing an animated setting keys it at the current frame.
    edited: (path, value, range) => {
      if (!isAnimated(path)) return
      setKey(path, value, range)
      keysChanged()
    },
    register: (path, ctl) => {
      let set = registry.get(path)
      if (!set) registry.set(path, (set = new Set()))
      set.add(ctl)
    },
  })
  window.addEventListener('keydown', (e) => {
    if (!selected || (e.key !== 'Delete' && e.key !== 'Backspace')) return
    const t = e.target
    if (t instanceof Element && t.closest('input, select, textarea, [contenteditable]')) return
    e.preventDefault()
    deleteKey(selected.path, selected.frame)
  })
}

function deleteKey(path: string, frame: number) {
  removeKey(path, frame)
  if (selected?.path === path && selected.frame === frame) selected = null
  keysChanged()
  setFrame(state.anim.frame)
  deps.setStatus(`Removed the ${pathLabel(path, controlLabel(path))} key at frame ${frame + 1}.`)
}

/** Label text of the on-screen slider for a path, if one is showing. */
function controlLabel(path: string): string | undefined {
  for (const c of registry.get(path) ?? []) {
    if (!c.el.isConnected) continue
    const t = c.el.querySelector('label')?.textContent
    if (t) return t
  }
  return undefined
}

/** Slider range for a path, from the track or from its slider. */
function sliderRange(path: string): [number, number] | null {
  const t = state.anim.tracks[path]
  if (t?.min !== undefined && t.max !== undefined) return [t.min, t.max]
  for (const c of registry.get(path) ?? []) {
    const r = c.el.querySelector<HTMLInputElement>('input[type=range]')
    if (r) return [Number(r.min), Number(r.max)]
  }
  return null
}

/** Wiggle values changed: re-render the frame without rebuilding the timeline. */
function wiggleChanged() {
  deps.keysChanged()
  setFrame(state.anim.frame)
}

/** Moves to a frame: writes animated values into the state and the sliders. */
export function setFrame(frame: number) {
  state.anim.frame = frame
  const paths = applyFrame(frame)
  for (const [path, c] of controls()) {
    if (!paths.includes(path)) continue
    const a = accessor(path)
    if (a) c.setValue(a.get())
  }
  if (paths.includes('strength')) deps.setStrength(state.strength)
  refreshDiamonds()
  updateFrameUi()
  deps.showFrame()
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function togglePlay() {
  if (playing) stopPlayback()
  else void play()
}

export function stopPlayback() {
  playing = false
  updatePlayButton()
}

async function play() {
  playing = true
  updatePlayButton()
  let shown = 0
  let since = performance.now()
  while (playing) {
    const start = performance.now()
    setFrame((state.anim.frame + 1) % state.anim.frames)
    await deps.idle()
    const wait = 1000 / state.anim.fps - (performance.now() - start)
    if (wait > 0) await sleep(wait)
    shown++
    const now = performance.now()
    if (now - since > 1000) {
      const fps = (shown * 1000) / (now - since)
      const rate = $('anim-rate')
      if (rate) rate.textContent = fps < state.anim.fps - 0.5 ? `${fps.toFixed(1)} fps, limited by rendering` : ''
      shown = 0
      since = now
    }
  }
  const rate = $('anim-rate')
  if (rate) rate.textContent = ''
}

const $ = (id: string) => document.getElementById(id)

function updatePlayButton() {
  const b = $('anim-play') as HTMLButtonElement | null
  if (!b) return
  b.innerHTML = icon(playing ? 'pause' : 'play')
  b.setAttribute('aria-label', playing ? 'Pause' : 'Play')
  b.title = playing ? 'Pause (Space)' : 'Play (Space)'
}

function updateFrameUi() {
  const a = state.anim
  const scrub = $('anim-scrub') as HTMLInputElement | null
  if (scrub) scrub.value = String(a.frame)
  const label = $('anim-frame')
  if (label) label.textContent = `${a.frame + 1} / ${a.frames}`
  host?.style.setProperty('--playhead', `${(a.frame / Math.max(1, a.frames - 1)) * 100}%`)
}

function numberField(label: string, value: number, min: number, max: number, onChange: (v: number) => void) {
  const wrap = document.createElement('label')
  wrap.className = 'anim-field'
  const span = document.createElement('span')
  span.textContent = label
  const input = document.createElement('input')
  input.type = 'number'
  input.className = 'num'
  input.min = String(min)
  input.max = String(max)
  input.value = String(value)
  input.addEventListener('change', () => {
    const v = Math.round(Math.min(max, Math.max(min, Number(input.value) || min)))
    input.value = String(v)
    onChange(v)
  })
  wrap.append(span, input)
  return wrap
}

export function renderTimeline() {
  if (!host) return
  const a = state.anim
  const play = document.createElement('button')
  play.type = 'button'
  play.id = 'anim-play'
  play.className = 'icon'
  play.addEventListener('click', togglePlay)

  const first = document.createElement('button')
  first.type = 'button'
  first.className = 'icon'
  first.innerHTML = icon('first')
  first.title = 'First frame'
  first.setAttribute('aria-label', 'First frame')
  first.addEventListener('click', () => setFrame(0))

  const track = document.createElement('div')
  track.className = 'anim-track'
  const scrub = document.createElement('input')
  scrub.type = 'range'
  scrub.id = 'anim-scrub'
  scrub.min = '0'
  scrub.max = String(a.frames - 1)
  scrub.step = '1'
  scrub.value = String(a.frame)
  scrub.setAttribute('aria-label', 'Frame')
  scrub.addEventListener('input', () => {
    stopPlayback()
    setFrame(Number(scrub.value))
  })
  track.append(scrub)

  const frameLabel = document.createElement('span')
  frameLabel.id = 'anim-frame'
  frameLabel.className = 'anim-frame'

  const easing = document.createElement('select')
  easing.setAttribute('aria-label', 'Easing between keyframes')
  easing.add(new Option('Smooth', 'smooth', false, a.easing === 'smooth'))
  easing.add(new Option('Linear', 'linear', false, a.easing === 'linear'))
  easing.addEventListener('change', () => {
    a.easing = easing.value as typeof a.easing
    keysChanged()
    setFrame(a.frame)
  })

  const clear = document.createElement('button')
  clear.type = 'button'
  clear.className = 'link'
  clear.textContent = 'Clear keys'
  clear.disabled = keyFrames().length === 0
  clear.addEventListener('click', () => {
    a.tracks = {}
    selected = null
    keysChanged()
    deps.setStatus('Removed all keyframes. Settings keep their values at this frame.')
  })

  const rate = document.createElement('span')
  rate.id = 'anim-rate'
  rate.className = 'hint'
  const cache = document.createElement('span')
  cache.id = 'anim-cache'
  cache.className = 'hint'

  const lead = document.createElement('div')
  lead.className = 'anim-lead'
  lead.append(play, first)
  const row1 = document.createElement('div')
  row1.className = 'anim-grid'
  row1.append(lead, track, frameLabel)
  const lanes = document.createElement('div')
  lanes.className = 'anim-grid anim-lanes'
  for (const path of Object.keys(a.tracks)) lanes.append(...laneRow(path))
  lanes.hidden = lanes.childElementCount === 0
  const row2 = document.createElement('div')
  row2.className = 'anim-row anim-settings'
  const hint = document.createElement('span')
  hint.className = 'hint'
  hint.textContent = keyFrames().length
    ? 'Drag a key to move it. Right-click it, or click it and press Delete, to remove it.'
    : 'Click ◆ next to a slider to key it at this frame.'
  row2.append(
    numberField('Frames', a.frames, 2, 600, (v) => {
      a.frames = v
      clampKeys()
      keysChanged()
      setFrame(a.frame)
    }),
    numberField('FPS', a.fps, 1, 60, (v) => {
      a.fps = v
    }),
    easing,
    clear,
    hint,
    cache,
    rate,
  )
  host.replaceChildren(row1, lanes, row2)
  updatePlayButton()
  updateFrameUi()
}

function smallButton(text: string, title: string, onClick: () => void) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'lane-btn'
  b.textContent = text
  b.title = title
  b.setAttribute('aria-label', title)
  b.addEventListener('click', onClick)
  return b
}

/** One timeline row per animated setting: name, wiggle, remove, and its keys. */
function laneRow(path: string): HTMLElement[] {
  const a = state.anim
  const t = a.tracks[path]
  const color = trackColor(path) ?? '#f0b84a'
  const name = pathLabel(path, controlLabel(path))

  const head = document.createElement('div')
  head.className = 'anim-lead lane-head'
  head.style.setProperty('--key', color)
  const label = document.createElement('span')
  label.className = 'lane-label'
  label.textContent = name
  label.title = name
  const range = sliderRange(path)
  const wig = smallButton('~', 'Wiggle: smooth random motion that loops', () => {
    if (t.wiggle) delete t.wiggle
    else {
      if (!range) return
      t.min ??= range[0]
      t.max ??= range[1]
      t.wiggle = { amount: 0.2, speed: 2, seed: 1 + Math.floor(Math.random() * 9999) }
    }
    keysChanged()
    setFrame(a.frame)
  })
  wig.setAttribute('aria-pressed', String(!!t.wiggle))
  wig.disabled = !range
  const del = smallButton('×', `Remove every ${name} key`, () => {
    removeTrack(path)
    if (selected?.path === path) selected = null
    keysChanged()
    setFrame(a.frame)
  })
  head.append(label, wig, del)

  const lane = document.createElement('div')
  lane.className = 'anim-lane'
  lane.style.setProperty('--key', color)
  const inner = document.createElement('div')
  inner.className = 'anim-lane-inner'
  lane.append(inner)
  const last = Math.max(1, a.frames - 1)
  const frameAt = (x: number) => {
    const r = inner.getBoundingClientRect()
    return Math.round(Math.min(1, Math.max(0, (x - r.left) / Math.max(1, r.width))) * last)
  }
  for (const [f] of t.keys) {
    const k = document.createElement('button')
    k.type = 'button'
    k.className = 'anim-key'
    if (selected?.path === path && selected.frame === f) k.classList.add('selected')
    k.style.left = `${(f / last) * 100}%`
    k.title = `${name}, frame ${f + 1}. Drag to move. Right-click to remove.`
    k.setAttribute('aria-label', `${name} key at frame ${f + 1}`)
    k.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      deleteKey(path, f)
    })
    k.addEventListener('keydown', (e) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return
      e.preventDefault()
      e.stopPropagation()
      deleteKey(path, f)
    })
    k.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      k.setPointerCapture(e.pointerId)
      const x0 = e.clientX
      let to = f
      let dragging = false
      const move = (ev: PointerEvent) => {
        if (!dragging && Math.abs(ev.clientX - x0) < 3) return
        dragging = true
        to = frameAt(ev.clientX)
        k.style.left = `${(to / last) * 100}%`
        k.title = `Frame ${to + 1}`
      }
      const up = () => {
        k.removeEventListener('pointermove', move)
        k.removeEventListener('pointerup', up)
        k.removeEventListener('pointercancel', up)
        stopPlayback()
        if (dragging && to !== f) {
          moveKey(path, f, to)
          selected = { path, frame: to }
          keysChanged()
          setFrame(to)
        } else {
          selected = { path, frame: f }
          renderTimeline()
          setFrame(f)
        }
        host.querySelector<HTMLButtonElement>('.anim-key.selected')?.focus()
      }
      k.addEventListener('pointermove', move)
      k.addEventListener('pointerup', up)
      k.addEventListener('pointercancel', up)
    })
    inner.append(k)
  }
  const tail = document.createElement('span')
  const row = [head, lane, tail]
  if (!t.wiggle) return row

  const w = t.wiggle
  const wHead = document.createElement('div')
  wHead.className = 'anim-lead lane-sub'
  wHead.textContent = 'Wiggle'
  const wBody = document.createElement('div')
  wBody.className = 'lane-wiggle'
  const amtLabel = document.createElement('label')
  amtLabel.className = 'anim-field'
  const amtText = document.createElement('span')
  amtText.textContent = 'Amount'
  const amt = document.createElement('input')
  amt.type = 'range'
  amt.min = '0'
  amt.max = '1'
  amt.step = '0.01'
  amt.value = String(w.amount)
  const amtValue = document.createElement('span')
  amtValue.className = 'hint'
  amtValue.textContent = `${Math.round(w.amount * 100)}%`
  amt.addEventListener('input', () => {
    w.amount = Number(amt.value)
    amtValue.textContent = `${Math.round(w.amount * 100)}%`
    wiggleChanged()
  })
  amtLabel.append(amtText, amt, amtValue)
  const speed = numberField('Speed', w.speed, 1, 12, (v) => {
    w.speed = v
    wiggleChanged()
  })
  speed.title = 'Waves per loop'
  const reseed = smallButton('New', 'New random motion', () => {
    w.seed = 1 + Math.floor(Math.random() * 9999)
    wiggleChanged()
  })
  wBody.append(amtLabel, speed, reseed)
  return [...row, wHead, wBody, document.createElement('span')]
}
