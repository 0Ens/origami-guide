import { Canvas } from '@react-three/fiber'
import type { FoldSequence } from '../fold-engine'
import { CAMERA } from './camera'
import { Lights } from './Lights'
import { Paper } from './Paper'

export interface PaperThumbnailProps {
  sequence: FoldSequence
  frontColor: string
  backColor: string
}

/**
 * A still picture of the finished model, for lists. Nothing moves, so the
 * canvas draws once and then sleeps; it ignores the pointer so a click
 * reaches the link around it.
 */
export default function PaperThumbnail({ sequence, frontColor, backColor }: PaperThumbnailProps) {
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} camera={CAMERA} style={{ pointerEvents: 'none' }}>
      <Lights />
      <Paper sequence={sequence} target={sequence.plans.length} frontColor={frontColor} backColor={backColor} />
    </Canvas>
  )
}
