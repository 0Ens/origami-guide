import { describe, expect, it } from 'vitest'
import sql from '../../../backend/src/main/resources/db/migration/V3__seed_models.sql?raw'
import { boundingBox } from './geometry'
import { parseFoldSpec } from './parse'
import { foldSequence } from './sequence'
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
