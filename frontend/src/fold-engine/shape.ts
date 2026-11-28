import { centroid, cross, lineThrough, rotateAroundLine, sub, type Line } from './geometry'
import { FoldError, type StepPlan } from './fold'
import type { Face, PaperState, ShapeSpec, Vec2 } from './types'

/** A turn around a line in the coordinates of the finished flat model. */
export interface Spin {
  readonly line: Line
  /** Right-hand rule along the line's direction. */
  readonly radians: number
}

/** One earlier fold opened part of the way. */
export interface Hinge extends Spin {
  /** Signed so that opening always lifts the paper away from what it lies on. */
  readonly radians: number
  readonly faces: ReadonlySet<string>
}

/**
 * Plans the last step, which bends the flat model into its 3D shape.
 *
 * Each opening names an earlier step. The paper that step moved is still
 * known by its face ids: a face cut later keeps its parent's id as a
 * prefix. That paper turns back around the step's fold line, which is
 * found again in today's coordinates through a face that has not moved
 * since, because a face keeps its own uv → xy mapping until it is folded.
 */
export function planShape(states: readonly PaperState[], plans: readonly StepPlan[], spec: ShapeSpec): StepPlan {
  const flat = states.at(-1)!
  const hinges = spec.opens.map((open) => {
    const { step, angle, keep = [] } = open
    const plan = stepPlan(plans, step, 'open')
    if (plan.motion.type !== 'hinge' || plan.motion.returns) {
      throw new FoldError(`Step ${step} is not a fold, so it cannot be opened`)
    }
    keep.forEach((later) => {
      stepPlan(plans, later, 'keep')
      if (later <= step) throw new FoldError(`Step ${later} to keep must come after step ${step}`)
    })

    const kept = keep.flatMap((later) => [...plans[later - 1].moving])
    const faces = flat.faces.filter((f) => descends(f.id, plan.moving) && !descends(f.id, kept))
    if (faces.length === 0) throw new FoldError(`Nothing is left to open from step ${step}`)

    const line = lineToday(plan, plans.slice(step), faces, step)
    return { line, radians: liftSign(flat, faces, line) * toRadians(angle), faces: new Set(faces.map((f) => f.id)) }
  })

  const opened = hinges.flatMap((h) => [...h.faces])
  if (new Set(opened).size !== opened.length) throw new FoldError('Two openings move the same paper')

  const turn = spec.turn && turnAround(flat, plans, spec.turn.about, spec.turn.angle)

  return {
    before: flat.faces,
    moving: new Set(turn ? flat.faces.map((f) => f.id) : opened),
    motion: { type: 'shape', hinges, ...(turn && { turn }) },
    after: flat,
  }
}

function turnAround(flat: PaperState, plans: readonly StepPlan[], step: number, angle: number): Spin {
  const plan = stepPlan(plans, step, 'turn around')
  if (plan.motion.type !== 'hinge') throw new FoldError(`Step ${step} has no fold line to turn around`)
  const faces = flat.faces.filter((f) => descends(f.id, plan.moving))
  return { line: lineToday(plan, plans.slice(step), faces, step), radians: toRadians(angle) }
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

function stepPlan(plans: readonly StepPlan[], step: number, role: string): StepPlan {
  if (!Number.isInteger(step) || step < 1 || step > plans.length) {
    throw new FoldError(`There is no step ${step} to ${role}`)
  }
  return plans[step - 1]
}

/** True when the face is one of `ancestors` or was cut from one of them. */
function descends(id: string, ancestors: Iterable<string>): boolean {
  for (const a of ancestors) if (id === a || id.startsWith(`${a}.`)) return true
  return false
}

/**
 * The fold line of a step in the finished model's coordinates. Its points
 * are carried over by a moved face: first to the sheet (uv) with the face
 * as it lay right after the step, then back with the face as it lies now.
 */
function lineToday(plan: StepPlan, later: readonly StepPlan[], faces: readonly Face[], step: number): Line {
  // Whole-model moves (flip, rotate) keep paper rigid; only later folds bend it.
  const refolded = later.filter((p) => p.motion.type === 'hinge').flatMap((p) => [...p.moving])
  const now = faces.find((f) => !descends(f.id, refolded))
  const then = now && plan.after.faces.find((f) => descends(now.id, [f.id]))
  if (!now || !then) throw new FoldError(`The paper of step ${step} has been folded again since`)

  const { origin, direction } = plan.motion.type === 'hinge' ? plan.motion.line : unreachable()
  const ends: [Vec2, Vec2] = [origin, [origin[0] + direction[0], origin[1] + direction[1]]]
  const [a, b] = ends.map((p) => toXy(now, toUv(then, p)))
  return lineThrough(a, b)
}

const unreachable = (): never => {
  throw new Error('unreachable')
}

/**
 * A face's mapping between sheet and model coordinates. Paper doesn't
 * stretch, so it is a rotation (maybe mirrored) plus a shift, fixed by
 * three corners that are not in one line.
 */
function frame(face: Face): { o: Vec2; e1: Vec2; e2: Vec2; uo: Vec2; u1: Vec2; u2: Vec2 } {
  const { uv, xy } = face
  let [i, j, best] = [1, 2, 0]
  for (let a = 1; a < uv.length; a++) {
    for (let b = a + 1; b < uv.length; b++) {
      const area = Math.abs(cross(sub(uv[a], uv[0]), sub(uv[b], uv[0])))
      if (area > best) [i, j, best] = [a, b, area]
    }
  }
  return { o: xy[0], e1: sub(xy[i], xy[0]), e2: sub(xy[j], xy[0]), uo: uv[0], u1: sub(uv[i], uv[0]), u2: sub(uv[j], uv[0]) }
}

/** Solves p = s·a + t·b for (s, t). */
function coefficients(p: Vec2, a: Vec2, b: Vec2): [number, number] {
  const det = cross(a, b)
  return [cross(p, b) / det, cross(a, p) / det]
}

function toUv(face: Face, p: Vec2): Vec2 {
  const f = frame(face)
  const [s, t] = coefficients(sub(p, f.o), f.e1, f.e2)
  return [f.uo[0] + s * f.u1[0] + t * f.u2[0], f.uo[1] + s * f.u1[1] + t * f.u2[1]]
}

function toXy(face: Face, p: Vec2): Vec2 {
  const f = frame(face)
  const [s, t] = coefficients(sub(p, f.uo), f.u1, f.u2)
  return [f.o[0] + s * f.e1[0] + t * f.e2[0], f.o[1] + s * f.e1[1] + t * f.e2[1]]
}

/**
 * +1 or -1 so that opening lifts the paper away from the rest: up when it
 * lies on top of the other paper, down when it lies underneath.
 */
function liftSign(state: PaperState, faces: readonly Face[], line: Line): 1 | -1 {
  const ids = new Set(faces.map((f) => f.id))
  const mean = (list: readonly Face[]) => list.reduce((sum, f) => sum + f.layer, 0) / list.length
  const rest = state.faces.filter((f) => !ids.has(f.id))
  const up = rest.length === 0 || mean(faces) >= mean(rest)
  const [x, y] = centroid(faces[0].xy)
  const lifts = rotateAroundLine([x, y, 0], line, 0.1)[2] > 0
  return up === lifts ? 1 : -1
}
