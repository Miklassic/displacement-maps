import type { MaterialOptions } from './material'

export type PatternId =
  | 'terrain'
  | 'noise'
  | 'cells'
  | 'waves'
  | 'bricks'
  | 'circuit'
  | 'wood'
  | 'weave'
  | 'scales'
  | 'biomech'

export type ParamValues = Record<string, number | string>

export interface ProceduralSource {
  kind: 'procedural'
  pattern: PatternId
  params: ParamValues
  seed: number
  warp: number
  /** Warp field offset in map widths, for Flow. */
  flowX?: number
  flowY?: number
  /** Animation time 0..1, for patterns that move on their own. */
  time?: number
  /** Pattern rendered ahead of time by several workers. Skips rendering. */
  raw?: Float32Array
}

export interface ImageSource {
  kind: 'image'
  /** Luminance, 0..1, size × size, row 0 at the top. */
  lum: Float32Array
  tileable: boolean
  /** Blend zone for tiling, as a fraction of the width (0..0.5). */
  blend: number
}

export interface Adjust {
  /** Percent of the map width. */
  flatten: number
  /** Percent of the map width. */
  blur: number
  stretch: boolean
  black: number
  white: number
  gamma: number
  /** Spread around mid-grey. 1 is unchanged, 0 is flat grey. */
  contrast: number
  invert: boolean
  /** Height remap, [x, y] pairs in 0..1, sorted by x. */
  curve: [number, number][]
  /** Step count. 0 is off. */
  terraces: number
  /** Share of each step that stays flat, 0..0.95. */
  terraceFlat: number
  /** Edge falloff strength, 0..1. */
  island: number
  /** Falloff radius, where 1 reaches the middle of each edge. */
  islandSize: number
}

export type BlendMode = 'add' | 'subtract' | 'detail' | 'multiply' | 'max' | 'min'

export interface LayerBlend {
  /** Ignored on the bottom layer. */
  mode: BlendMode
  opacity: number
  invert: boolean
}

export type LayerSource = (ProceduralSource | ImageSource) & LayerBlend

export interface Job {
  size: number
  /** Bottom first. */
  layers: LayerSource[]
  adjust: Adjust
}

export type WorkerRequest =
  | { id: number; kind: 'build'; job: Job }
  | { id: number; kind: 'rows'; source: ProceduralSource; size: number; y0: number; y1: number }
  /** AO for a padded band of rows. */
  | { id: number; kind: 'ao'; band: Float32Array; size: number; margin: number; rows: number; opts: MaterialOptions }
  /** Curvature and roughness for a full map, plus AO when `ao` is set. */
  | { id: number; kind: 'material'; height: Float32Array; size: number; ao: boolean; opts: MaterialOptions }

export interface JobResult {
  id: number
  /** Height for build, pattern rows for rows, AO rows for ao. */
  height: Float32Array
  ms: number
  /** Only for kind 'material'. */
  material?: { ao: Float32Array | null; curvature: Float32Array; roughness: Float32Array }
}
