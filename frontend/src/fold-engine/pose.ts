import { length, lerp, lerp2, rotate2, rotateAroundLine, sub } from './geometry'
import type { Motion, StepPlan } from './fold'
import { stackLevels } from './layers'
import { pocketOffset } from './shape'
import type { Face, PaperState, Vec2, Vec3 } from './types'

/** Height of one sheet of paper, in sheet units (the sheet is 1 wide). */
export const LAYER_GAP = 0.002

/** Peak angle of a fold-and-unfold, a little short of flat so layers don't clash. */
const CREASE_PEAK = 0.95 * Math.PI

/** A face placed in 3D, ready to be turned into a mesh. */
export interface FacePose {
  readonly id: string
  /** Original sheet coordinates, for texturing and crease lines. */
  readonly uv: readonly Vec2[]
  /** Current position, same vertex order as `uv`. */
  readonly vertices: readonly Vec3[]
  /** Whether the face is moving in the current step. */
  readonly moving: boolean
  /**
   * Set when the face is bent: the face as small triangles, three vertices
   * each, wound like the face. A flat face is drawn as a fan of `vertices`.
   */
  readonly surface?: readonly Vec3[]
}

/** A model at rest: every face flat on the table at its stack height. */
export function poseFlat(state: PaperState): FacePose[] {
  const levels = stackLevels(state.faces)
  return state.faces.map((face) => ({
    id: face.id,
    uv: face.uv,
    vertices: face.xy.map(([x, y]): Vec3 => [x, y, levels.get(face.id)! * LAYER_GAP]),
    moving: false,
  }))
}

/**
 * A step in progress: `t = 0` is the start of the step and `t = 1` its end.
 * Moving faces turn around the hinge from their flat positions, and every
 * face's height eases from its old stack level to its new one, so the
 * last frame matches `poseFlat(plan.after)` exactly.
 */
export function poseStep(plan: StepPlan, t: number): FacePose[] {
  const progress = Math.min(1, Math.max(0, t))
  const { motion } = plan
  if (motion.type === 'shape') return poseShape(plan, motion, progress)
  const levelsBefore = stackLevels(plan.before)
  const levelsAfter = stackLevels(plan.after.faces)
  const transform = motionAt(motion, progress)

  return plan.before.map((face: Face) => {
    const moving = plan.moving.has(face.id)
    const height = lerp(levelsBefore.get(face.id)!, levelsAfter.get(face.id)!, progress) * LAYER_GAP
    const vertices = face.xy.map((p): Vec3 => {
      const [x, y, z] = moving ? transform(p) : [p[0], p[1], 0]
      return [x, y, z + height]
    })
    return { id: face.id, uv: face.uv, vertices, moving }
  })
}

/** Where a point of a moving face is at `t`, before stacking height is added. */
function motionAt(motion: Exclude<Motion, { type: 'shape' }>, t: number): (p: Vec2) => Vec3 {
  switch (motion.type) {
    case 'hinge': {
      const angle = motion.sign * (motion.returns ? CREASE_PEAK * Math.sin(Math.PI * t) : Math.PI * t)
      return (p) => rotateAroundLine([p[0], p[1], 0], motion.line, angle)
    }
    case 'flip':
      return (p) => rotateAroundLine([p[0], p[1], 0], motion.axis, Math.PI * t)
    case 'rotate':
      return (p) => {
        const [x, y] = rotate2(p, motion.center, motion.radians * t)
        return [x, y, 0]
      }
  }
}

/**
 * The last step: openings turn on their hinges, a pocket bends its walls
 * apart, and then the whole model turns. Heights stay those of the flat
 * model; it is lifted at the end so it rests on the table.
 */
function poseShape(plan: StepPlan, motion: Extract<Motion, { type: 'shape' }>, progress: number): FacePose[] {
  const { hinges, pocket, turn } = motion
  const levels = stackLevels(plan.before)
  const heightOf = (id: string) => levels.get(id)! * LAYER_GAP
  // Each opening turns around its fold line raised to the paper it moves,
  // so a thick stack stays on its fold instead of sliding off it.
  const pivots = hinges.map((hinge) => {
    const heights = [...hinge.faces].map(heightOf)
    return heights.reduce((sum, h) => sum + h, 0) / heights.length
  })

  const shaped = plan.before.map((face): FacePose => {
    const height = heightOf(face.id)
    // Openings never share paper, so a face turns on one hinge at most.
    const hinge = hinges.findIndex((h) => h.faces.has(face.id))
    const side = pocket?.sides.get(face.id) ?? 0
    const place = ([x, y]: Vec2): Vec3 => {
      let p: Vec3 = [x, y, height + (pocket ? side * pocketOffset(pocket, [x, y]) * progress : 0)]
      if (hinge >= 0) {
        const pivot = pivots[hinge]
        const [px, py, pz] = rotateAroundLine([x, y, height - pivot], hinges[hinge].line, hinges[hinge].radians * progress)
        p = [px, py, pz + pivot]
      }
      return turn ? rotateAroundLine(p, turn.line, turn.radians * progress) : p
    }
    const moving = plan.moving.has(face.id)
    if (!pocket) return { id: face.id, uv: face.uv, vertices: face.xy.map(place), moving }
    const grid = gridOf(face)
    return { id: face.id, uv: grid.uv, vertices: grid.xy.map(place), moving, surface: grid.triangles.map(place) }
  })

  // Paper that swings below the table is pushed back up, so the model rests on it.
  const points = (f: FacePose) => f.surface ?? f.vertices
  const lowest = Math.min(...shaped.flatMap((f) => points(f).map((v) => v[2])))
  if (lowest >= 0) return shaped
  const lift = (vs: readonly Vec3[]) => vs.map(([x, y, z]): Vec3 => [x, y, z - lowest])
  return shaped.map((f) => ({ ...f, vertices: lift(f.vertices), ...(f.surface && { surface: lift(f.surface) }) }))
}

/** Spacing of the grid a bent face is drawn with, in sheet widths. */
const GRID_STEP = 0.03

interface Grid {
  /** The outline with extra points along every edge, in sheet and model coordinates. */
  readonly uv: readonly Vec2[]
  readonly xy: readonly Vec2[]
  /** Small triangles covering the face, three points each. */
  readonly triangles: readonly Vec2[]
}

const grids = new WeakMap<Face, Grid>()

/**
 * Cuts a face into small triangles so it can bend. Each triangle of the
 * face's fan is split into an n by n grid, with the same n for every edge,
 * so the outline runs exactly along the grid's border. The small triangles
 * keep the fan's winding, which tells the viewer the paper's front side.
 */
function gridOf(face: Face): Grid {
  const cached = grids.get(face)
  if (cached) return cached
  const { uv, xy } = face
  let widest = 0
  for (const a of xy) for (const b of xy) widest = Math.max(widest, length(sub(a, b)))
  const n = Math.max(1, Math.ceil(widest / GRID_STEP))

  const outline = (points: readonly Vec2[]) =>
    points.flatMap((p, i) => {
      const next = points[(i + 1) % points.length]
      return Array.from({ length: n }, (_, k) => lerp2(p, next, k / n))
    })
  const triangles: Vec2[] = []
  const a = xy[0]
  for (let i = 1; i < xy.length - 1; i++) {
    const [ab, ac] = [sub(xy[i], a), sub(xy[i + 1], a)]
    const at = (s: number, t: number): Vec2 => [a[0] + (ab[0] * s + ac[0] * t) / n, a[1] + (ab[1] * s + ac[1] * t) / n]
    for (let s = 0; s < n; s++) {
      for (let t = 0; s + t < n; t++) {
        triangles.push(at(s, t), at(s + 1, t), at(s, t + 1))
        if (s + t < n - 1) triangles.push(at(s + 1, t), at(s + 1, t + 1), at(s, t + 1))
      }
    }
  }
  const grid = { uv: outline(uv), xy: outline(xy), triangles }
  grids.set(face, grid)
  return grid
}
