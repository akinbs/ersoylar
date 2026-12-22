import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { createSceneModel, PART_NAMES } from './model'
import type { SceneModel } from './model'
import { sampleJourney } from './journey'
import { createResolutionGovernor, getQuality } from './quality'

const MODEL_URL = '/models/ersoylar-scene.glb?v=optimised-5'
// Start the download together with the code, before the canvas has mounted.
useGLTF.preload(MODEL_URL)

export type CameraView = 'journey' | 'overview' | 'balcony' | 'truck'
export interface SceneCanvasProps {
  view: CameraView
  resetKey: number
  onReady: (model: SceneModel) => void
}

function SceneObjects({ onReady }: Pick<SceneCanvasProps, 'onReady'>) {
  const invalidate = useThree((state) => state.invalidate)
  const { scene } = useGLTF(MODEL_URL)
  const model = useMemo(() => createSceneModel(scene, invalidate), [scene, invalidate])
  useEffect(() => {
    onReady(model)
    // Development access for the next block; production exposes no global API.
    if (import.meta.env.DEV) window.__ERSOYLAR_SCENE__ = model
    return () => {
      if (window.__ERSOYLAR_SCENE__ === model) delete window.__ERSOYLAR_SCENE__
    }
  }, [model, onReady])
  return <primitive object={model.root} dispose={null} />
}

function CameraRig({ view, resetKey, model }: Pick<SceneCanvasProps, 'view' | 'resetKey'> & { model: SceneModel | null }) {
  const { camera, size, invalidate, gl } = useThree()
  const [wideLayout, setWideLayout] = useState(() => window.matchMedia('(min-width: 701px)').matches)
  const controls = useRef<OrbitControlsImpl>(null)
  useEffect(() => {
    const media = window.matchMedia('(min-width: 701px)')
    const update = () => { setWideLayout(media.matches); invalidate() }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [invalidate])
  // Distance the stylesheet pushes the canvas below the intro text on narrow screens.
  // The scale keeps the phone framing that used to come from an oversized, cropped canvas.
  const { canvasShift, sceneScale, panelHeight } = useMemo(() => {
    const style = getComputedStyle(gl.domElement)
    return {
      canvasShift: parseFloat(style.getPropertyValue('--canvas-shift')) || 0,
      // Phones: the story panel docked below the canvas, off screen during the intro.
      panelHeight: parseFloat(style.getPropertyValue('--panel-height')) || 0,
      sceneScale: parseFloat(style.getPropertyValue('--scene-scale')) || 1,
    }
  }, [gl, size.width, size.height])
  const governor = useMemo(() => createResolutionGovernor(gl.getPixelRatio()), [gl])
  const shadowPose = useRef({ transfer: -1, descent: -1 })
  const vectors = useMemo(() => ({ target: new THREE.Vector3(), track: new THREE.Vector3(), offset: new THREE.Vector3(), opening: new THREE.Vector3(-3.3, 10.6, 0.7) }), [])
  // The light is fixed: shadows only change when the model does, not when the camera moves.
  useEffect(() => { gl.shadowMap.needsUpdate = true; invalidate() }, [gl, model, view, invalidate])
  useFrame(() => {
    if (view !== 'journey' || !model) return
    const c = camera as THREE.OrthographicCamera
    const pose = sampleJourney(model.journey.progress)
    if (shadowPose.current.transfer !== pose.transfer || shadowPose.current.descent !== pose.descent) {
      shadowPose.current = { transfer: pose.transfer, descent: pose.descent }
      gl.shadowMap.needsUpdate = true
    }
    // Resizing here is flicker-free, because the frame is drawn right afterwards.
    const ratio = governor(performance.now())
    if (ratio !== null) gl.setPixelRatio(ratio)
    vectors.track.copy(model.parts.platform.position)
    vectors.track.x -= 0.8
    vectors.track.y += 0.8
    vectors.target.lerpVectors(vectors.opening, vectors.track, pose.cameraFollow)
    vectors.offset.set(9 + pose.descent * 5, 5 + pose.descent * 3, 15 + pose.descent * 9)
    c.position.copy(vectors.target).add(vectors.offset)
    // Keep the original framing, but render into the whole screen. Previously
    // the left 24% was outside the canvas and cut the building off mid-facade.
    const compositionWidth = wideLayout ? size.width * 0.76 : size.width * sceneScale
    // The shifted part of the canvas is below the stage: frame only what is visible.
    const hiddenHeight = (canvasShift - panelHeight) * pose.introOpacity
    const visibleHeight = size.height - hiddenHeight
    const nearZoom = Math.min(compositionWidth / 7.8, visibleHeight / 6.4)
    const farZoom = panelHeight
      ? Math.min(size.width / 8.4, visibleHeight / 7.4)
      : Math.min(compositionWidth / (compositionWidth < 650 ? 14.5 : 13), visibleHeight / 9.8)
    c.zoom = THREE.MathUtils.lerp(nearZoom, farZoom, pose.descent)
    // Tall phones: let the truck come to rest on the panel instead of floating above it.
    const settle = panelHeight ? Math.max(0, visibleHeight - farZoom * 7.4) / 2 * pose.descent : 0
    c.setViewOffset(size.width, size.height, wideLayout ? -size.width * 0.12 : 0, hiddenHeight / 2 - settle, size.width, size.height)
    c.lookAt(vectors.target)
    c.updateProjectionMatrix()
  })
  useEffect(() => {
    // Also runs when the model arrives, so the opening frame is drawn before any scroll.
    if (view === 'journey') { invalidate(); return }
    const c = camera as THREE.OrthographicCamera
    const close = view === 'balcony'
    const truck = view === 'truck'
    const target = truck ? new THREE.Vector3(3.7, 1.5, 1.1) : close ? new THREE.Vector3(-3.3, 10.6, 0.7) : new THREE.Vector3(-0.8, 6.4, 0)
    c.position.copy(target).add(truck ? new THREE.Vector3(-7, 4, 11) : close ? new THREE.Vector3(9, 5, 15) : new THREE.Vector3(17, 10, 27))
    // Fit the complete scene at both narrow and wide aspect ratios.
    const compositionWidth = wideLayout ? size.width * 0.76 : size.width * sceneScale
    c.setViewOffset(size.width, size.height, wideLayout ? -size.width * 0.12 : 0, 0, size.width, size.height)
    c.zoom = truck ? Math.min(compositionWidth / 8.4, size.height / 6.8) : close ? Math.min(compositionWidth / 7.5, size.height / 5.8) : Math.min(compositionWidth / 18.5, size.height / 16.8)
    c.lookAt(target)
    c.updateProjectionMatrix()
    if (controls.current) {
      controls.current.target.copy(target)
      controls.current.update()
    }
    invalidate()
  }, [camera, size.width, size.height, view, resetKey, wideLayout, sceneScale, model, invalidate])
  if (view === 'journey') return null
  return (
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08}
      enablePan={false} enableZoom={false} minPolarAngle={0.45} maxPolarAngle={1.48}
      minAzimuthAngle={-0.65} maxAzimuthAngle={1.05} />
  )
}

function Ground() {
  return (
    <group name="ground">
      {/* Only as large as the shadows it catches: every covered pixel samples the shadow map. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1, -0.012, -4]} receiveShadow>
        <planeGeometry args={[30, 26]} />
        <shadowMaterial transparent opacity={0.20} />
      </mesh>
    </group>
  )
}

export default function SceneCanvas({ view, resetKey, onReady }: SceneCanvasProps) {
  const [contextLost, setContextLost] = useState(false)
  const [model, setModel] = useState<SceneModel | null>(null)
  const [quality] = useState(getQuality)
  const handleReady = useCallback((next: SceneModel) => {
    setModel(next)
    onReady(next)
  }, [onReady])
  return (
    <div className="scene-viewport" role="img" aria-label="Mobil yük asansörü sahnesi: solda apartman ve balkon, sağ altta sabit kamyon, üç parçalı ray üzerinde yatay platform ve üç koli.">
      <Canvas orthographic camera={{ position: [17, 16, 27], near: 0.1, far: 180, zoom: 40 }}
        shadows dpr={[1, quality.maxPixelRatio]} frameloop="demand" resize={{ scroll: false }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        fallback={<div className="scene-fallback">Bu sahne için WebGL destekleyen bir tarayıcı gerekiyor.</div>}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          gl.shadowMap.type = THREE.PCFSoftShadowMap
          gl.shadowMap.autoUpdate = false
          gl.shadowMap.needsUpdate = true
          gl.domElement.addEventListener('webglcontextlost', () => setContextLost(true))
          gl.domElement.addEventListener('webglcontextrestored', () => { gl.shadowMap.needsUpdate = true; setContextLost(false) })
        }}>
        <ambientLight intensity={0.55} />
        <hemisphereLight args={['#ffffff', '#9da8a8', 0.65]} />
        <directionalLight position={[-5, 20, 12]} intensity={2.8} castShadow
          shadow-mapSize={[quality.shadowMapSize, quality.shadowMapSize]} shadow-radius={3} shadow-bias={-0.0003} shadow-normalBias={0.04}
          shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={19}
          shadow-camera-bottom={-15} shadow-camera-far={65} />
        <directionalLight position={[12, 10, -8]} intensity={1.5} color="#e0edff" />
        <Environment frames={1} resolution={128} environmentIntensity={0.7}>
          <Lightformer form="rect" intensity={3} position={[-8, 15, 8]} scale={[8, 12, 1]} rotation={[0, -Math.PI / 4, 0]} />
          <Lightformer form="rect" intensity={2} position={[10, 9, -8]} scale={[10, 8, 1]} rotation={[0, Math.PI / 2, 0]} />
          <Lightformer form="rect" intensity={1} position={[0, 18, 0]} scale={[18, 18, 1]} rotation={[Math.PI / 2, 0, 0]} />
        </Environment>
        <Suspense fallback={null}><SceneObjects onReady={handleReady} /></Suspense>
        <Ground />
        <CameraRig view={view} resetKey={resetKey} model={model} />
      </Canvas>
      {contextLost && <div className="scene-fallback" role="alert">3D bağlantısı kesildi. Sayfayı yenileyerek sahneyi tekrar açabilirsiniz.</div>}
    </div>
  )
}

declare global {
  interface Window { __ERSOYLAR_SCENE__?: SceneModel }
}

export { PART_NAMES }
