import { accessor, applyFrame, clampKeys, hasKey, isAnimated, keyFrames, removeKey, setKey } from './anim'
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
    toggle: (path, value, step) => {
      if (hasKey(path)) removeKey(path)
      else setKey(path, value, step)
      keysChanged()
    },
    // Editing an animated setting keys it at the current frame.
    edited: (path, value, step) => {
      if (!isAnimated(path)) return
      setKey(path, value, step)
      keysChanged()
    },
    register: (path, ctl) => {
      let set = registry.get(path)
      if (!set) registry.set(path, (set = new Set()))
      set.add(ctl)
    },
  })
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
  const ticks = document.createElement('div')
  ticks.className = 'anim-ticks'
  const last = Math.max(1, a.frames - 1)
  for (const f of keyFrames()) {
    const t = document.createElement('button')
    t.type = 'button'
    t.className = 'anim-tick'
    t.style.left = `${(f / last) * 100}%`
    t.title = `Keyframe at frame ${f + 1}`
    t.setAttribute('aria-label', `Go to keyframe at frame ${f + 1}`)
    t.addEventListener('click', () => setFrame(f))
    ticks.append(t)
  }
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
  track.append(ticks, scrub)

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
    keysChanged()
    deps.setStatus('Removed all keyframes. Settings keep their values at this frame.')
  })

  const rate = document.createElement('span')
  rate.id = 'anim-rate'
  rate.className = 'hint'
  const cache = document.createElement('span')
  cache.id = 'anim-cache'
  cache.className = 'hint'

  const row1 = document.createElement('div')
  row1.className = 'anim-row'
  row1.append(play, first, track, frameLabel)
  const row2 = document.createElement('div')
  row2.className = 'anim-row anim-settings'
  const hint = document.createElement('span')
  hint.className = 'hint'
  hint.textContent = keyFrames().length ? '' : 'Click ◆ next to a slider to key it at this frame.'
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
  host.replaceChildren(row1, row2)
  updatePlayButton()
  updateFrameUi()
}
