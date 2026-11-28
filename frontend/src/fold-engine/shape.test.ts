import { describe, expect, it } from 'vitest'
import { parseFoldSpec } from './parse'
import { LAYER_GAP, poseStep, type FacePose } from './pose'
import { foldSequence, poseAt } from './sequence'
import type { FoldSpec, ShapeSpec } from './types'

const inHalf = (direction: 'valley' | 'mountain'): FoldSpec =>
  ({ kind: 'fold', line: [[0, 0.5], [1, 0.5]], direction, moving: [0.5, 0.9] })

const finalPose = (specs: FoldSpec[]) => poseAt(foldSequence(specs), specs.length)
/** The final pose split into the paper the first step moved and the rest. */
const byFirstFold = (specs: FoldSpec[]) => {
  const moved = foldSequence(specs).plans[0].moving
  const pose = finalPose(specs)
  return [pose.filter((f) => !moved.has(f.id)), pose.filter((f) => moved.has(f.id))]
}
const zs = (faces: FacePose[]) => faces.flatMap((f) => f.vertices.map((v) => v[2]))
const ys = (faces: FacePose[]) => faces.flatMap((f) => f.vertices.map((v) => v[1]))
/** Heights of the outline points that lie on the line y = `y` of the flat model. */
const zsAlong = (faces: FacePose[], y: number) =>
  faces.flatMap((f) => f.vertices.filter((v) => Math.abs(v[1] - y) < 1e-6).map((v) => v[2]))
const pocket = { between: 1, closed: [], depth: 0.1 }

describe('shape steps', () => {
  it('parses openings, kept steps and a turn', () => {
    const json = { kind: 'shape', opens: [{ step: 2, angle: 30, keep: [3] }], turn: { about: 2, angle: 90 } }
    expect(parseFoldSpec(json)).toEqual(json)
    expect(() => parseFoldSpec({ kind: 'shape', opens: [{ step: 1, angle: 200 }] })).toThrow(/between 0 and 180/)
    expect(() => parseFoldSpec({ kind: 'shape', opens: [], turn: 90 })).toThrow(/fold.turn must be an object/)
  })

  it('parses a pocket', () => {
    const json = { kind: 'shape', opens: [], pocket: { between: 2, closed: [3, 4], depth: 0.1 } }
    expect(parseFoldSpec(json)).toEqual(json)
    expect(() => parseFoldSpec({ ...json, pocket: { ...json.pocket, depth: 0 } })).toThrow(/depth must be above 0/)
    expect(() => parseFoldSpec({ ...json, pocket: { between: 2, depth: 0.1 } })).toThrow(/closed must be a list/)
  })

  it('bends a pocket open: joined at its fold, wide open at the far edge', () => {
    const [rest, wall] = byFirstFold([inHalf('valley'), { kind: 'shape', opens: [], pocket }])
    // At the fold both walls meet, only a sheet apart.
    const fold = [...zsAlong(rest, 0.5), ...zsAlong(wall, 0.5)]
    expect(Math.max(...fold) - Math.min(...fold)).toBeLessThan(2 * LAYER_GAP)
    // At the open edge each wall has moved out by the depth: the wall on top up, the other down.
    const gap = Math.min(...zsAlong(wall, 0)) - Math.max(...zsAlong(rest, 0))
    expect(gap).toBeCloseTo(2 * pocket.depth, 2)
    expect(Math.min(...zs(rest))).toBeCloseTo(0)
  })

  it('draws a bent face as many small triangles', () => {
    const pose = finalPose([inHalf('valley'), { kind: 'shape', opens: [], pocket }])
    for (const face of pose) {
      expect(face.surface!.length % 3).toBe(0)
      expect(face.surface!.length / 3).toBeGreaterThan(100)
      expect(face.vertices.length).toBe(face.uv.length)
    }
  })

  it('stands an opened fold upright and leaves the rest flat', () => {
    const [still, opened] = byFirstFold([inHalf('valley'), { kind: 'shape', opens: [{ step: 1, angle: 90 }] }])
    expect(Math.max(...zs(still))).toBeCloseTo(0)
    expect(Math.max(...zs(opened))).toBeCloseTo(0.5, 2)
    ys(opened).forEach((y) => expect(y).toBeCloseTo(0.5, 2))
  })

  it('opens paper that lies underneath downwards, then lifts the model onto the table', () => {
    const [still, opened] = byFirstFold([inHalf('mountain'), { kind: 'shape', opens: [{ step: 1, angle: 90 }] }])
    expect(Math.min(...zs(opened))).toBeCloseTo(0)
    zs(still).forEach((z) => expect(z).toBeCloseTo(0.5, 2))
  })

  it('turns the whole model around the fold line of a step', () => {
    const pose = finalPose([inHalf('valley'), { kind: 'shape', opens: [], turn: { about: 1, angle: 90 } }])
    ys(pose).forEach((y) => expect(y).toBeCloseTo(0.5, 2))
    expect(Math.min(...zs(pose))).toBeCloseTo(0)
    expect(Math.max(...zs(pose))).toBeCloseTo(0.5, 2)
  })

  it('keeps the paper of later steps closed', () => {
    const specs: FoldSpec[] = [
      inHalf('valley'),
      { kind: 'fold', line: [[0.5, 0], [0.5, 1]], direction: 'valley', moving: [0.9, 0.25], layers: 'top' },
      { kind: 'shape', opens: [{ step: 1, angle: 90, keep: [2] }] },
    ]
    const plan = foldSequence(specs).plans.at(-1)!
    const kept = foldSequence(specs).plans[1].moving
    if (plan.motion.type !== 'shape') throw new Error('expected a shape step')
    const opened = [...plan.motion.hinges[0].faces]
    expect(opened.length).toBeGreaterThan(0)
    opened.forEach((id) => kept.forEach((k) => expect(id.startsWith(k)).toBe(false)))
  })

  it('rests in its shape at the end of the sequence', () => {
    const specs: FoldSpec[] = [inHalf('valley'), { kind: 'shape', opens: [{ step: 1, angle: 45 }] }]
    const sequence = foldSequence(specs)
    expect(poseAt(sequence, 2)).toEqual(poseStep(sequence.plans[1], 1))
    expect(poseAt(sequence, 1.5)).not.toEqual(poseAt(sequence, 2))
  })

  it.each<[string, ShapeSpec, RegExp]>([
    ['a step that is not a fold', { kind: 'shape', opens: [{ step: 2, angle: 90 }] }, /Step 2 is not a fold/],
    ['a missing step', { kind: 'shape', opens: [{ step: 5, angle: 90 }] }, /no step 5 to open/],
    ['keeping an earlier step', { kind: 'shape', opens: [{ step: 1, angle: 90, keep: [1] }] }, /must come after/],
    ['the same paper twice', { kind: 'shape', opens: [{ step: 1, angle: 90 }, { step: 1, angle: 45 }] }, /same paper/],
    ['a turn without a fold line', { kind: 'shape', opens: [], turn: { about: 2, angle: 90 } }, /no fold line/],
    ['a pocket on a step that is not a fold', { kind: 'shape', opens: [], pocket: { ...pocket, between: 2 } }, /Step 2 is not a fold/],
    ['a pocket closed by an earlier step', { kind: 'shape', opens: [], pocket: { ...pocket, closed: [1] } }, /must come after/],
    ['a pocket with openings', { kind: 'shape', opens: [{ step: 1, angle: 90 }], pocket }, /together with other folds/],
  ])('rejects %s', (_, shape, message) => {
    expect(() => foldSequence([inHalf('valley'), { kind: 'flip' }, shape])).toThrow(message)
  })

  it('must be the last step', () => {
    const specs: FoldSpec[] = [inHalf('valley'), { kind: 'shape', opens: [{ step: 1, angle: 90 }] }, { kind: 'flip' }]
    expect(() => foldSequence(specs)).toThrow(/Nothing can follow a shape step/)
  })
})
