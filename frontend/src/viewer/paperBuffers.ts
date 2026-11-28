import type { FacePose, Vec2, Vec3 } from '../fold-engine'

/** Flat arrays ready to upload to the GPU, plus what the camera needs to frame them. */
export interface PaperBuffers {
  /** Triangles as xyz triples, three vertices each. */
  readonly triangles: Float32Array
  /** Face outlines as xyz line segments, two vertices each. */
  readonly edges: Float32Array
  /** Middle of the paper seen from above, so the model stays centred as it changes shape. */
  readonly center: Vec2
  /** Lowest and highest point, so guides can float just above or below the paper. */
  readonly zRange: readonly [number, number]
}

/**
 * Turns posed faces into buffers. Faces are convex, so a flat one is a
 * triangle fan; a bent one brings its own small triangles. Vertices keep the
 * face's own order, which is counter-clockwise on the sheet's front: a
 * triangle's normal therefore points out of the front side of the paper,
 * wherever the face has been folded to. The viewer relies on this to paint
 * the front and back colours.
 */
export function paperBuffers(poses: readonly FacePose[]): PaperBuffers {
  const surfaces = poses.map((face) => face.surface ?? fan(face.vertices))
  const pointCount = surfaces.reduce((sum, surface) => sum + surface.length, 0)
  const edgeCount = poses.reduce((sum, face) => sum + face.vertices.length, 0)
  const triangles = new Float32Array(pointCount * 3)
  const edges = new Float32Array(edgeCount * 6)

  let [t, e] = [0, 0]
  let [minX, minY, minZ] = [Infinity, Infinity, Infinity]
  let [maxX, maxY, maxZ] = [-Infinity, -Infinity, -Infinity]

  // The triangles cover each whole face, outline included, so they also give the bounds.
  for (const surface of surfaces) {
    for (const v of surface) {
      triangles.set(v, t)
      t += 3
      minX = Math.min(minX, v[0])
      minY = Math.min(minY, v[1])
      minZ = Math.min(minZ, v[2])
      maxX = Math.max(maxX, v[0])
      maxY = Math.max(maxY, v[1])
      maxZ = Math.max(maxZ, v[2])
    }
  }
  for (const { vertices } of poses) {
    vertices.forEach((v, i) => {
      edges.set(v, e)
      edges.set(vertices[(i + 1) % vertices.length], e + 3)
      e += 6
    })
  }

  return {
    triangles,
    edges,
    center: [(minX + maxX) / 2, (minY + maxY) / 2],
    zRange: [minZ, maxZ],
  }
}

/** A convex face as a fan from its first vertex, three vertices per triangle. */
const fan = (vertices: readonly Vec3[]): Vec3[] => vertices.slice(1, -1).flatMap((v, i) => [vertices[0], v, vertices[i + 2]])
