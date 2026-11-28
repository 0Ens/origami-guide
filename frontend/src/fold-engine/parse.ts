import { FoldError } from './fold'
import type { FoldSpec, PocketSpec, TurnModel, Vec2 } from './types'

/**
 * Turns untrusted JSON (e.g. from the API) into a FoldSpec, or explains
 * what is wrong with it. Unknown properties are ignored.
 */
export function parseFoldSpec(input: unknown): FoldSpec {
  const value = object(input, 'fold')
  switch (value.kind) {
    case 'fold':
    case 'crease': {
      const direction = value.direction
      if (direction !== 'valley' && direction !== 'mountain') {
        throw new FoldError(`fold.direction must be "valley" or "mountain", got ${JSON.stringify(direction)}`)
      }
      const layers = value.layers
      if (layers !== undefined && layers !== 'all' && layers !== 'top') {
        throw new FoldError(`fold.layers must be "all" or "top", got ${JSON.stringify(layers)}`)
      }
      if (!Array.isArray(value.line) || value.line.length !== 2) {
        throw new FoldError('fold.line must be a pair of points')
      }
      return {
        kind: value.kind,
        line: [point(value.line[0], 'fold.line[0]'), point(value.line[1], 'fold.line[1]')],
        direction,
        moving: point(value.moving, 'fold.moving'),
        ...(layers && { layers }),
      }
    }
    case 'flip':
      return { kind: 'flip' }
    case 'rotate':
      return { kind: 'rotate', angle: number(value.angle, 'fold.angle') }
    case 'shape': {
      if (!Array.isArray(value.opens)) throw new FoldError('fold.opens must be a list')
      const opens = value.opens.map((item: unknown, i: number) => {
        const open = object(item, `fold.opens[${i}]`)
        const angle = number(open.angle, `fold.opens[${i}].angle`)
        if (angle < 0 || angle > 180) throw new FoldError(`fold.opens[${i}].angle must be between 0 and 180`)
        if (open.keep !== undefined && !Array.isArray(open.keep)) {
          throw new FoldError(`fold.opens[${i}].keep must be a list of steps`)
        }
        const keep = (open.keep as unknown[] | undefined)?.map((s, j) => number(s, `fold.opens[${i}].keep[${j}]`))
        return { step: number(open.step, `fold.opens[${i}].step`), angle, ...(keep && { keep }) }
      })
      return {
        kind: 'shape',
        opens,
        ...(value.pocket !== undefined && { pocket: pocketSpec(value.pocket) }),
        ...(value.turn !== undefined && { turn: turnModel(value.turn) }),
      }
    }
    default:
      throw new FoldError(`Unknown fold kind ${JSON.stringify(value.kind)}`)
  }
}

function pocketSpec(input: unknown): PocketSpec {
  const pocket = object(input, 'fold.pocket')
  if (!Array.isArray(pocket.closed)) throw new FoldError('fold.pocket.closed must be a list of steps')
  const depth = number(pocket.depth, 'fold.pocket.depth')
  if (depth <= 0 || depth > 0.5) throw new FoldError('fold.pocket.depth must be above 0 and at most 0.5')
  return {
    between: number(pocket.between, 'fold.pocket.between'),
    closed: pocket.closed.map((s: unknown, i: number) => number(s, `fold.pocket.closed[${i}]`)),
    depth,
  }
}

function turnModel(input: unknown): TurnModel {
  const turn = object(input, 'fold.turn')
  return { about: number(turn.about, 'fold.turn.about'), angle: number(turn.angle, 'fold.turn.angle') }
}

function object(input: unknown, path: string): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new FoldError(`${path} must be an object`)
  }
  return input as Record<string, unknown>
}

function number(input: unknown, path: string): number {
  if (typeof input !== 'number' || !Number.isFinite(input)) {
    throw new FoldError(`${path} must be a finite number`)
  }
  return input
}

function point(input: unknown, path: string): Vec2 {
  if (!Array.isArray(input) || input.length !== 2) {
    throw new FoldError(`${path} must be an [x, y] pair`)
  }
  return [number(input[0], `${path}[0]`), number(input[1], `${path}[1]`)]
}
