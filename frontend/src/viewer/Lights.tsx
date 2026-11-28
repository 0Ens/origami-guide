/** Soft light from above, plus a weaker one from below so the underside reads when the model is turned over. */
export function Lights() {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#b8b0a4', 1.2]} />
      <directionalLight position={[0.8, 2.5, 1.5]} intensity={1.6} />
      <directionalLight position={[-1, -2, -0.5]} intensity={0.5} />
    </>
  )
}
