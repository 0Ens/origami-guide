import { describe, expect, it } from 'vitest'
import sql from '../../../backend/src/main/resources/db/migration/V3__seed_models.sql?raw'
import { boundingBox } from './geometry'
import { parseFoldSpec } from './parse'
import type { FacePose } from './pose'
import { foldSequence, poseAt } from './sequence'
import type { PaperState, Vec2 } from './types'

/** The steps of every seeded model, read straight from the migration. */
const models = new Map(
  sql
    .split('-- model: ')
    .slice(1)
    .map((block) => [
      block.split(/\r?\n/)[0],
      [...block.matchAll(/'(\{"kind".*?\})'/g)].map((match) => parseFoldSpec(JSON.parse(match[1]))),
    ]),
)

const run = (slug: string) => foldSequence(models.get(slug)!)
const box = (state: PaperState) => boundingBox(state.faces.flatMap((f) => f.xy))
const finished = (slug: string) => poseAt(run(slug), models.get(slug)!.length)
const span = (faces: readonly FacePose[], axis: 0 | 1 | 2) => {
  const values = faces.flatMap((f) => f.vertices.map((v) => v[axis]))
  return [Math.min(...values), Math.max(...values)]
}
const hasPoint = (state: PaperState, [x, y]: Vec2) =>
  state.faces.some((f) => f.xy.some(([px, py]) => Math.hypot(px - x, py - y) < 0.01))

describe('seed models', () => {
  it('contains the three models', () => {
    expect([...models.keys()]).toEqual(['dog-face', 'cup', 'paper-airplane'])
  })

  it.each(['dog-face', 'cup', 'paper-airplane'])('%s folds without slivers', (slug) => {
    for (const state of run(slug).states) {
      for (const face of state.faces) {
        const { min, max } = boundingBox(face.xy)
        expect(Math.min(max[0] - min[0], max[1] - min[1])).toBeGreaterThan(0.01)
      }
    }
  })

  it('dog-face: both ears hang below the forehead line', () => {
    const end = run('dog-face').states.at(-1)!
    expect(hasPoint(end, [0.09, 0.12])).toBe(true)
    expect(hasPoint(end, [0.91, 0.12])).toBe(true)
    expect(box(end).max[1]).toBeCloseTo(0.5)
    expect(box(end).min[1]).toBeCloseTo(-0.06)
  })

  it('cup: ends with both top flaps folded down', () => {
    const end = run('cup').states.at(-1)!
    expect(box(end).min[1]).toBeCloseTo(0.5)
    expect(box(end).max[1]).toBeCloseTo(0.9142)
  })

  it('cup: stands on its base with the mouth open', () => {
    const cup = finished('cup')
    const [bottom, top] = span(cup, 2)
    expect(bottom).toBeCloseTo(0)
    expect(top).toBeGreaterThan(0.4)
    // The base is a fold, so it stays narrow; the mouth opens wide at the top.
    const base = cup.flatMap((f) => f.vertices).filter((v) => v[2] < 0.01)
    base.forEach((v) => expect(v[1]).toBeCloseTo(0.5, 1))
    expect(span(cup, 1)[1] - span(cup, 1)[0]).toBeGreaterThan(0.15)
  })

  it('paper-airplane: spreads level wings on both sides of a hanging body', () => {
    const { plans } = run('paper-airplane')
    const shape = plans.at(-1)!.motion
    if (shape.type !== 'shape') throw new Error('expected the last step to be a shape')
    const plane = finished('paper-airplane')
    const [keel] = span(plane, 2)
    expect(keel).toBeCloseTo(0)
    const wings = shape.hinges.map((h) => plane.filter((f) => h.faces.has(f.id)))
    for (const wing of wings) {
      for (const face of wing) {
        const [low, high] = span([face], 2)
        expect(high - low).toBeLessThan(0.01)
        expect(low).toBeGreaterThan(0.1)
      }
    }
    // Both wings leave the body at the same height.
    const [first, second] = wings.map((w) => span(w, 2)[0])
    expect(first).toBeCloseTo(second, 2)
    // One wing reaches out to each side of the body.
    const [left, right] = wings.map((w) => span(w, 0)).sort((a, b) => a[0] - b[0])
    expect(left[0]).toBeLessThan(0.15)
    expect(right[1]).toBeGreaterThan(0.6)
  })

  it.each([7, 9])('paper-airplane: step %i takes the whole wing, one half of the paper', (step) => {
    const { plans, states } = run('paper-airplane')
    const { before, moving } = plans[step - 1]
    // A wing is everything beyond the fold line on one half of the sheet.
    const movingFaces = before.filter((f) => moving.has(f.id))
    const onRightHalf = movingFaces.map((f) => f.uv.reduce((sum, p) => sum + p[0], 0) / f.uv.length > 0.5)
    expect(new Set(onRightHalf).size).toBe(1)
    expect(movingFaces).toHaveLength(states[6].faces.length / 2)
  })
})
