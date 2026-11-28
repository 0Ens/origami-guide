/**
 * Core types of the fold engine.
 *
 * Coordinates: the unfolded sheet is the unit square [0,1]×[0,1] with the
 * origin bottom-left and y pointing up. The front (coloured) side faces the
 * viewer, i.e. +z. Between steps the model is always flat, so its state is
 * purely 2D plus a stacking order; 3D only appears while a step animates.
 */

export type Vec2 = readonly [number, number]
export type Vec3 = readonly [number, number, number]

/**
 * A planar piece of paper bounded by creases and/or the sheet's edges.
 * Faces are convex: they start as the square and are only ever cut by lines.
 */
export interface Face {
  /** Stable id, derived from the parent's id when a face is split. */
  readonly id: string
  /** Outline in original sheet coordinates, counter-clockwise. */
  readonly uv: readonly Vec2[]
  /** Outline in the current flat model, same vertex order as `uv`. */
  readonly xy: readonly Vec2[]
  /** Stacking order: higher layers lie closer to the viewer. */
  readonly layer: number
}

export interface PaperState {
  readonly faces: readonly Face[]
}

export type FoldDirection = 'valley' | 'mountain'

/** Which layers a fold takes along. */
export type LayerSelection =
  /** Every layer on the moving side of the line. */
  | 'all'
  /** The topmost layer under `moving`, plus all paper attached to it on that side. */
  | 'top'

/** Fold along a line. */
export interface LineFoldSpec {
  /** `fold` stays folded; `crease` folds and unfolds again, leaving a crease. */
  readonly kind: 'fold' | 'crease'
  /** Two distinct points on the fold line, in current model coordinates. */
  readonly line: readonly [Vec2, Vec2]
  /** Valley: the moving part comes towards the viewer. Mountain: it goes behind. */
  readonly direction: FoldDirection
  /** Any point on the side of the line that moves. */
  readonly moving: Vec2
  /** Defaults to `all`. */
  readonly layers?: LayerSelection
}

/** Turn the model over, left edge to right. */
export interface FlipSpec {
  readonly kind: 'flip'
}

/** Rotate the model in the table plane around its centre. */
export interface RotateSpec {
  readonly kind: 'rotate'
  /** Degrees, counter-clockwise. */
  readonly angle: number
}

/**
 * Gives the finished model its 3D shape, like opening a cup or spreading
 * a plane's wings. It must be the last step: afterwards the paper is no
 * longer flat, so no fold could follow.
 */
export interface ShapeSpec {
  readonly kind: 'shape'
  /** Earlier folds to open part of the way. */
  readonly opens: readonly OpenFold[]
  /** The walls of a pocket bulge apart, like the mouth of a cup. */
  readonly pocket?: PocketSpec
  /** Then the whole model turns, for example to stand on its base. */
  readonly turn?: TurnModel
}

/**
 * A pocket that is pushed open: the paper bends instead of turning on a
 * hinge. Its two walls stay joined along their fold lines and bulge apart
 * most where they are farthest from all of them, at the mouth.
 */
export interface PocketSpec {
  /** The step whose fold joins the walls: the paper it moved is one wall. */
  readonly between: number
  /** Later steps whose fold lines also hold the walls together. Their paper belongs to the other wall. */
  readonly closed: readonly number[]
  /** How far each wall moves out at the widest point, in sheet widths. */
  readonly depth: number
}

export interface TurnModel {
  /** The step whose fold line is the axis, such as the base of a cup. */
  readonly about: number
  /** Degrees, right-hand rule along the line as that step gave it. */
  readonly angle: number
}

export interface OpenFold {
  /** The step whose fold opens again; the paper it moved turns back. */
  readonly step: number
  /** How far: 0 stays closed, 180 lays the paper flat again. */
  readonly angle: number
  /** Later steps whose paper stays where it is, even if it came from `step`. */
  readonly keep?: readonly number[]
}

export type FoldSpec = LineFoldSpec | FlipSpec | RotateSpec | ShapeSpec
