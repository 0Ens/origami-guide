import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import type { FoldSequence } from '../fold-engine'
import { CAMERA } from './camera'
import { CameraReset } from './CameraReset'
import { Lights } from './Lights'
import { Paper } from './Paper'
import './PaperViewer.css'

export interface PaperViewerProps {
  sequence: FoldSequence
  /** Step to show: 0 is the blank sheet, n the model after step n. Changes animate. */
  step: number
  frontColor: string
  backColor: string
  /** Describes the scene for screen readers. */
  label: string
  /** Increase to put the camera back to its starting view. */
  cameraResets?: number
  /** Changing it shows `step` at once instead of folding through every step in between. */
  scene?: string
}

/**
 * The 3D view of a model. Rendering is on demand: nothing is drawn while
 * the paper and the camera are still, which saves battery on phones.
 */
export default function PaperViewer({
  sequence,
  step,
  frontColor,
  backColor,
  label,
  cameraResets = 0,
  scene,
}: PaperViewerProps) {
  return (
    <div className="paper-viewer" role="img" aria-label={label}>
      <Canvas frameloop="demand" dpr={[1, 2]} camera={CAMERA}>
        <Lights />
        <Paper key={scene} sequence={sequence} target={step} frontColor={frontColor} backColor={backColor} />
        <OrbitControls makeDefault enablePan={false} minDistance={0.7} maxDistance={4} />
        <CameraReset signal={cameraResets} />
      </Canvas>
    </div>
  )
}
