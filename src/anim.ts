import { PATTERNS } from './patterns'
import { state, type Track } from './state'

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
  const s = track.step
  return s > 0 ? Number((Math.round(v / s) * s).toFixed(6)) : v
}

export function hasKey(path: string, frame = state.anim.frame): boolean {
  return state.anim.tracks[path]?.keys.some((k) => k[0] === frame) ?? false
}

export function isAnimated(path: string): boolean {
  return (state.anim.tracks[path]?.keys.length ?? 0) > 0
}

export function setKey(path: string, value: number, step: number, frame = state.anim.frame) {
  const tracks = state.anim.tracks
  const t = (tracks[path] ??= { step, keys: [] })
  t.step = step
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

/** Every frame that holds at least one key, for the timeline ticks. */
export function keyFrames(): number[] {
  const all = new Set<number>()
  for (const t of Object.values(state.anim.tracks)) for (const [f] of t.keys) all.add(f)
  return [...all].sort((a, b) => a - b)
}

/** True when frames differ: keys exist, or some layer flows. */
export function hasAnimation(): boolean {
  return keyFrames().length > 0 || state.layers.some((l) => l.visible && l.flow > 0 && l.warp > 0)
}

/** Animation time 0..1, used by flow. Frame `frames` wraps to 0 so loops are seamless. */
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
