import { PATTERNS, patternMoves } from './patterns'
import { layerName, state, type Track } from './state'
import type { KeyRange } from './ui'

// Keyframes. A track maps a setting path to [frame, value] keys. Paths:
//   layer.<id>.opacity | layer.<id>.warp | layer.<id>.flow | layer.<id>.p.<param>
//   adjust.<key> | material.<key> | color.cavity | color.edges
//   normalDepth | strength

interface Accessor {
  get: () => number
  set: (v: number) => void
}

export function accessor(path: string): Accessor | null {
  const parts = path.split('.')
  if (parts[0] === 'layer') {
    const layer = state.layers.find((l) => l.id === Number(parts[1]))
    if (!layer) return null
    const field = parts[2]
    if (field === 'p') {
      const key = parts[3]
      const def = PATTERNS[layer.pattern].params.find((d) => d.key === key)
      if (layer.kind !== 'procedural' || !def || def.kind !== 'range') return null
      const values = layer.params[layer.pattern]
      return { get: () => Number(values[key]), set: (v) => (values[key] = v) }
    }
    if (field === 'opacity' || field === 'warp' || field === 'flow') {
      return { get: () => layer[field], set: (v) => (layer[field] = v) }
    }
    return null
  }
  if (parts[0] === 'adjust' || parts[0] === 'material' || parts[0] === 'color') {
    const obj = state[parts[0]] as unknown as Record<string, unknown>
    const key = parts[1]
    if (typeof obj[key] !== 'number') return null
    return { get: () => obj[key] as number, set: (v) => (obj[key] = v) }
  }
  if (path === 'normalDepth' || path === 'strength') {
    return { get: () => state[path], set: (v) => (state[path] = v) }
  }
  return null
}

const ease = (t: number) => (state.anim.easing === 'smooth' ? t * t * (3 - 2 * t) : t)

/** Track colours in the timeline and on the diamonds. */
export const TRACK_COLORS = ['#f0b84a', '#5ec8f2', '#f07a8a', '#8fd16a', '#b48cf2', '#f29a5e', '#5ee0c0', '#e88ae0']

export function trackColor(path: string): string | null {
  const t = state.anim.tracks[path]
  if (!t) return null
  return TRACK_COLORS[(t.color ?? 0) % TRACK_COLORS.length]
}

function freeColor(): number {
  const used = new Set(Object.values(state.anim.tracks).map((t) => t.color ?? 0))
  for (let i = 0; i < TRACK_COLORS.length; i++) if (!used.has(i)) return i
  return Object.keys(state.anim.tracks).length % TRACK_COLORS.length
}

/**
 * Smooth random wave in -1..1. Every partial runs a whole number of cycles
 * per loop, so the last frame leads straight back into the first.
 */
export function wiggleWave(t: number, speed: number, seed: number): number {
  const ph = (k: number) => (Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1
  const s = Math.max(1, Math.round(speed))
  const w =
    Math.sin(2 * Math.PI * (s * t + ph(1))) +
    0.5 * Math.sin(2 * Math.PI * (2 * s * t + ph(2))) +
    0.3 * Math.sin(2 * Math.PI * (3 * s * t + ph(3)))
  return w / 1.8
}

export function sample(track: Track, frame: number): number {
  const k = track.keys
  if (k.length === 0) return 0
  let v: number
  if (frame <= k[0][0]) v = k[0][1]
  else if (frame >= k[k.length - 1][0]) v = k[k.length - 1][1]
  else {
    let i = 0
    while (frame > k[i + 1][0]) i++
    const [f0, v0] = k[i]
    const [f1, v1] = k[i + 1]
    v = v0 + (v1 - v0) * ease((frame - f0) / (f1 - f0))
  }
  const w = track.wiggle
  if (w && w.amount > 0 && track.min !== undefined && track.max !== undefined) {
    const half = ((track.max - track.min) * w.amount) / 2
    v = Math.min(track.max, Math.max(track.min, v + half * wiggleWave(timeOf(frame), w.speed, w.seed)))
  }
  const s = track.step
  return s > 0 ? Number((Math.round(v / s) * s).toFixed(6)) : v
}

export function hasKey(path: string, frame = state.anim.frame): boolean {
  return state.anim.tracks[path]?.keys.some((k) => k[0] === frame) ?? false
}

export function isAnimated(path: string): boolean {
  return (state.anim.tracks[path]?.keys.length ?? 0) > 0
}

export function setKey(path: string, value: number, range: KeyRange, frame = state.anim.frame) {
  const tracks = state.anim.tracks
  const t = (tracks[path] ??= { step: range.step, keys: [], color: freeColor() })
  t.step = range.step
  t.min = range.min
  t.max = range.max
  const i = t.keys.findIndex((k) => k[0] === frame)
  if (i >= 0) t.keys[i][1] = value
  else {
    t.keys.push([frame, value])
    t.keys.sort((a, b) => a[0] - b[0])
  }
}

export function removeKey(path: string, frame = state.anim.frame) {
  const t = state.anim.tracks[path]
  if (!t) return
  t.keys = t.keys.filter((k) => k[0] !== frame)
  if (t.keys.length === 0) delete state.anim.tracks[path]
}

/** Writes every animated value for `frame` into the state. Returns the paths it set. */
export function applyFrame(frame: number): string[] {
  const set: string[] = []
  for (const [path, track] of Object.entries(state.anim.tracks)) {
    const a = accessor(path)
    if (!a) continue
    a.set(sample(track, frame))
    set.push(path)
  }
  return set
}

/** Removes a whole track. */
export function removeTrack(path: string) {
  delete state.anim.tracks[path]
}

/** Moves a key to another frame. Replaces a key already there. */
export function moveKey(path: string, from: number, to: number) {
  const t = state.anim.tracks[path]
  if (!t || from === to) return
  const key = t.keys.find((k) => k[0] === from)
  if (!key) return
  t.keys = t.keys.filter((k) => k[0] !== to)
  key[0] = to
  t.keys.sort((a, b) => a[0] - b[0])
}

/** Readable name for a setting path, for the timeline rows. */
export function pathLabel(path: string, fallback?: string): string {
  const parts = path.split('.')
  if (parts[0] === 'layer') {
    const i = state.layers.findIndex((l) => l.id === Number(parts[1]))
    const layer = state.layers[i]
    if (!layer) return path
    let what = fallback ?? parts.slice(2).join('.')
    if (parts[2] === 'p') what = PATTERNS[layer.pattern].params.find((d) => d.key === parts[3])?.label ?? parts[3]
    else if (parts[2] === 'opacity') what = 'Opacity'
    else if (parts[2] === 'warp') what = 'Warp'
    else if (parts[2] === 'flow') what = 'Warp flow'
    return `${i + 1} ${layerName(layer)}: ${what}`
  }
  if (fallback) return fallback
  if (path === 'normalDepth') return 'Relief depth'
  if (path === 'strength') return '3D strength'
  const key = parts[parts.length - 1]
  return key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1').toLowerCase()
}

/** Every frame that holds at least one key, for the timeline ticks. */
export function keyFrames(): number[] {
  const all = new Set<number>()
  for (const t of Object.values(state.anim.tracks)) for (const [f] of t.keys) all.add(f)
  return [...all].sort((a, b) => a - b)
}

/** True when frames differ: keys exist, a layer flows, or a pattern moves on its own. */
export function hasAnimation(): boolean {
  return (
    keyFrames().length > 0 ||
    state.layers.some(
      (l) =>
        l.visible &&
        l.kind === 'procedural' &&
        ((l.flow > 0 && l.warp > 0) || patternMoves(l.pattern, l.params[l.pattern])),
    )
  )
}

/** Animation time 0..1, used by flow, wiggle and moving patterns. Frame `frames` wraps to 0 so loops are seamless. */
export function timeOf(frame: number): number {
  return frame / Math.max(1, state.anim.frames)
}

/** Drops keys past the last frame after the frame count shrinks. */
export function clampKeys() {
  const last = state.anim.frames - 1
  for (const [path, t] of Object.entries(state.anim.tracks)) {
    t.keys = t.keys.filter((k) => k[0] <= last)
    if (t.keys.length === 0) delete state.anim.tracks[path]
  }
  state.anim.frame = Math.min(state.anim.frame, last)
}
