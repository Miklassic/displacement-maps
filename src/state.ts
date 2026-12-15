import { defaultColor, type ColorSettings } from './color'
import { IDENTITY_CURVE, type CurvePoint } from './curve'
import { PATTERNS, defaultParams } from './patterns'
import type { Adjust, BlendMode, ParamValues, PatternId } from './types'

export const PREVIEW = 512
export const MAX_LAYERS = 6

export type ExportFormat = 'png16' | 'png8' | 'exr'
export type ViewMap = 'color' | 'height' | 'normal' | 'ao' | 'curvature' | 'roughness'
export type ExportMap = ViewMap | 'set'

export interface MaterialSettings {
  /** Percent of the width. */
  aoRadius: number
  aoStrength: number
  /** Percent of the width. */
  curvScale: number
  curvStrength: number
  roughBase: number
  roughVary: number
}

export interface Layer {
  id: number
  kind: 'procedural' | 'image'
  pattern: PatternId
  /** Values for every pattern, so switching pattern and back keeps them. */
  params: Record<PatternId, ParamValues>
  seed: number
  warp: number
  /** How far the warp field travels in a loop over the animation. 0 is still. */
  flow: number
  tileImage: boolean
  /** Tiling blend zone, percent of the width. */
  blend: number
  mode: BlendMode
  opacity: number
  invert: boolean
  visible: boolean
  /** Panel state: expanded or collapsed. */
  open: boolean
}

export interface AppState {
  /** Bottom first. */
  layers: Layer[]
  adjust: Adjust
  strength: number
  tiled2d: boolean
  view2d: ViewMap
  exportMap: ExportMap
  exportSize: number
  /** Each map type keeps its own format. */
  formats: Record<ExportMap, ExportFormat>
  /** Relief depth, percent of the width. Drives normals, AO and curvature. */
  normalDepth: number
  normalY: 'gl' | 'dx'
  material: MaterialSettings
  /** Apply AO and roughness to the 3D preview. */
  material3d: boolean
  color: ColorSettings
  anim: AnimState
}

/** One animated value: keys as [frame, value], sorted by frame. */
export interface Track {
  /** Slider step. Integer settings stay integers between keys. */
  step: number
  keys: [number, number][]
  /** Slider range. Wiggle scales to it and stays inside it. */
  min?: number
  max?: number
  /** Colour slot in the timeline, 0..7. */
  color?: number
  /** Smooth random motion on top of the keys. Loops with the animation. */
  wiggle?: Wiggle
}

export interface Wiggle {
  /** Share of the slider range, 0..1. */
  amount: number
  /** Cycles per loop. A whole number, so the loop is seamless. */
  speed: number
  seed: number
}

export interface AnimState {
  frames: number
  fps: number
  frame: number
  easing: 'smooth' | 'linear'
  /** By setting path, such as adjust.blur or layer.3.p.scale. */
  tracks: Record<string, Track>
}

export function defaultAnim(): AnimState {
  return { frames: 48, fps: 24, frame: 0, easing: 'smooth', tracks: {} }
}

export interface LoadedImage {
  bitmap: ImageBitmap
  name: string
  /** Luminance at PREVIEW size. */
  preview: Float32Array
}

/** Images by layer id. Kept out of AppState so presets stay plain JSON. */
export const images = new Map<number, LoadedImage>()

export const BLEND_MODES: [BlendMode, string][] = [
  ['detail', 'Detail'],
  ['add', 'Add'],
  ['subtract', 'Subtract'],
  ['multiply', 'Multiply'],
  ['max', 'Max'],
  ['min', 'Min'],
]

export function defaultAdjust(): Adjust {
  return {
    flatten: 0,
    blur: 0,
    stretch: true,
    black: 0,
    white: 1,
    gamma: 1,
    contrast: 1,
    invert: false,
    curve: IDENTITY_CURVE.map((p) => [...p] as CurvePoint),
    terraces: 0,
    terraceFlat: 0.6,
    island: 0,
    islandSize: 0.9,
  }
}

let nextId = 1

export function newLayer(over: Partial<Layer> = {}): Layer {
  return {
    id: nextId++,
    kind: 'procedural',
    pattern: 'terrain',
    params: Object.fromEntries(
      (Object.keys(PATTERNS) as PatternId[]).map((id) => [id, defaultParams(id)]),
    ) as Record<PatternId, ParamValues>,
    seed: 1,
    warp: 0,
    flow: 0,
    tileImage: false,
    blend: 25,
    mode: 'detail',
    opacity: 0.5,
    invert: false,
    visible: true,
    open: true,
    ...over,
  }
}

export function defaultState(): AppState {
  return {
    layers: [newLayer({ opacity: 1 })],
    adjust: defaultAdjust(),
    strength: 0.12,
    tiled2d: false,
    view2d: 'height',
    exportMap: 'height',
    exportSize: 2048,
    formats: { color: 'png8', height: 'png16', normal: 'png8', ao: 'png8', curvature: 'png8', roughness: 'png8', set: 'png8' },
    normalDepth: 12,
    normalY: 'gl',
    material: defaultMaterial(),
    material3d: true,
    color: defaultColor(),
    anim: defaultAnim(),
  }
}

export function defaultMaterial(): MaterialSettings {
  return { aoRadius: 3, aoStrength: 1, curvScale: 0.4, curvStrength: 1, roughBase: 0.6, roughVary: 0.3 }
}

export const state: AppState = defaultState()

export function layerName(l: Layer): string {
  if (l.kind === 'image') return images.get(l.id)?.name ?? 'Image'
  return PATTERNS[l.pattern].label
}

/** True when every visible layer repeats at its edges. */
export function stackTiles(): boolean {
  return state.layers.filter((l) => l.visible).every((l) => l.kind === 'procedural' || l.tileImage)
}
