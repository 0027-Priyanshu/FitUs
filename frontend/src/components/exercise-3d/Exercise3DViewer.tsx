import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, useAnimations, useGLTF } from '@react-three/drei'
import { AlertTriangle, Box } from 'lucide-react'
import * as THREE from 'three'
import { ExerciseVisual } from '@/components/common/ExerciseVisual'
import { Badge } from '@/components/ui/badge'
import {
  ATHLETE_GLB_URL,
  getAnimationSpec,
  type CameraPreset,
  type PlaybackSpeed,
} from './animationRegistry'
import { ExercisePlaybackControls } from './ExercisePlaybackControls'
import { MuscleHighlightOverlay } from './MuscleHighlightOverlay'

interface Exercise3DViewerProps {
  exerciseSlug?: string | null
  exerciseName: string
  primaryMuscles: string[]
  secondaryMuscles: string[]
}

type ViewerTheme = 'dark' | 'light'

interface ThemePalette {
  background: string
  bodyBase: string
  neutralBase: string
  primaryColor: string
  primaryEmissive: string
  primaryEmissiveIntensity: number
  secondaryColor: string
  secondaryEmissive: string
  secondaryEmissiveIntensity: number
  roughness: number
  metalness: number
  floorColor: string
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  keyIntensity: number
  fillColor: string
  fillIntensity: number
  rimColor: string
  rimIntensity: number
  backFillColor: string
  backFillIntensity: number
}

// Clean #F7F8FA white studio tuned for realistic human skin + red active muscle highlights
const WHITE_STUDIO: ThemePalette = {
  background: '#F7F8FA',
  bodyBase: '#D0A286',
  neutralBase: '#CA9B7F',
  primaryColor: '#FF3030',
  primaryEmissive: '#B81818',
  primaryEmissiveIntensity: 0.06,
  secondaryColor: '#FF8585',
  secondaryEmissive: '#C45252',
  secondaryEmissiveIntensity: 0.03,
  roughness: 0.56,
  metalness: 0.0,
  floorColor: '#ECEFF4',
  hemiSky: '#FFFFFF',
  hemiGround: '#B8A89A',
  hemiIntensity: 0.92,
  keyIntensity: 1.9,
  fillColor: '#E2E9F5',
  fillIntensity: 0.62,
  rimColor: '#DDE4D6',
  rimIntensity: 0.85,
  backFillColor: '#EAEFF5',
  backFillIntensity: 0.65,
}

const VIEWER_THEMES: Record<ViewerTheme, ThemePalette> = {
  dark: WHITE_STUDIO,
  light: WHITE_STUDIO,
}

const CAMERA_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  front: [0, 1.08, 4.1],
  side: [4.1, 1.08, 0],
  back: [0, 1.08, -4.1],
}

function readDocumentTheme(): ViewerTheme {
  if (typeof document === 'undefined') return 'dark'
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
}

function useDocumentTheme(): ViewerTheme {
  const [theme, setTheme] = useState<ViewerTheme>(readDocumentTheme)

  useEffect(() => {
    setTheme(readDocumentTheme())
    const observer = new MutationObserver(() => {
      setTheme(readDocumentTheme())
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  return theme
}

function hasWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

class ViewerErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

function CameraRig({ view }: { view: CameraPreset }) {
  const { camera } = useThree()
  useEffect(() => {
    const [x, y, z] = CAMERA_POSITIONS[view]
    camera.position.set(x, y, z)
    camera.lookAt(0, 0.92, 0)
  }, [camera, view])
  return <OrbitControls target={[0, 0.92, 0]} enablePan={false} minDistance={1.8} maxDistance={6.5} />
}

// Maps backend muscle slugs (e.g. 'quads', 'core', 'full-body') to exact GLB material names
const MUSCLE_ALIASES: Record<string, string[]> = {
  quads: ['quadriceps'],
  quad: ['quadriceps'],
  core: ['abs', 'obliques'],
  back: ['upper-back', 'lats'],
  delts: ['shoulders'],
  deltoids: ['shoulders'],
  pecs: ['chest'],
  'full-body': ['quadriceps', 'glutes', 'calves', 'shoulders', 'abs'],
  'full body': ['quadriceps', 'glutes', 'calves', 'shoulders', 'abs'],
}

function expandMuscleSet(muscles: string[]): Set<string> {
  const expanded = new Set<string>()
  for (const raw of muscles) {
    const slug = raw.trim().toLowerCase()
    expanded.add(slug)
    const aliases = MUSCLE_ALIASES[slug]
    if (aliases) {
      for (const a of aliases) expanded.add(a)
    }
  }
  return expanded
}

function AthleteModel({
  clipName,
  playing,
  speed,
  primaryMuscles,
  secondaryMuscles,
  palette,
}: {
  clipName: string | null
  playing: boolean
  speed: PlaybackSpeed
  primaryMuscles: string[]
  secondaryMuscles: string[]
  palette: ThemePalette
}) {
  const groupRef = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(ATHLETE_GLB_URL)
  const { actions, mixer } = useAnimations(animations, groupRef)

  const primarySet = useMemo(() => expandMuscleSet(primaryMuscles), [primaryMuscles])
  const secondarySet = useMemo(() => expandMuscleSet(secondaryMuscles), [secondaryMuscles])

  // Apply realistic human skin, eye preservation, and red active muscle highlights
  useEffect(() => {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        const key = `${obj.name} ${obj.material.name}`.toLowerCase()
        const hasVertexColors = Boolean(obj.geometry.getAttribute('color'))
        obj.material.vertexColors = hasVertexColors
        if (key.includes('eye')) {
          obj.material.color.set('#FFFFFF')
          obj.material.emissive.set('#000000')
          obj.material.emissiveIntensity = 0
          obj.material.roughness = 0.14
          obj.material.metalness = 0.0
          obj.material.needsUpdate = true
          return
        }
        if (key.includes('apparel') || key.includes('shorts')) {
          obj.material.color.set('#24252B')
          obj.material.emissive.set('#000000')
          obj.material.emissiveIntensity = 0
          obj.material.roughness = 0.78
          obj.material.metalness = 0.0
          obj.material.needsUpdate = true
          return
        }
        const isPrimary = Array.from(primarySet).some((m) => key.includes(m))
        const isSecondary = !isPrimary && Array.from(secondarySet).some((m) => key.includes(m))
        obj.material.roughness = palette.roughness
        obj.material.metalness = palette.metalness
        if (isPrimary) {
          obj.material.color.set(palette.primaryColor)
          obj.material.emissive.set(palette.primaryEmissive)
          obj.material.emissiveIntensity = palette.primaryEmissiveIntensity
        } else if (isSecondary) {
          obj.material.color.set(palette.secondaryColor)
          obj.material.emissive.set(palette.secondaryEmissive)
          obj.material.emissiveIntensity = palette.secondaryEmissiveIntensity
        } else {
          const isNeutral = key.includes('neutral')
          obj.material.color.set(isNeutral ? palette.neutralBase : palette.bodyBase)
          obj.material.emissive.set('#000000')
          obj.material.emissiveIntensity = 0
        }
        obj.material.needsUpdate = true
      }
    })
  }, [scene, primarySet, secondarySet, palette])

  // Mount/switch active AnimationClip cleanly without resetting on Pause or Speed changes
  useEffect(() => {
    mixer.stopAllAction()
    if (!clipName) return
    const action = actions[clipName]
    if (!action) return
    action.reset()
    action.setEffectiveWeight(1)
    action.setLoop(THREE.LoopRepeat, Infinity)
    action.play()
    return () => {
      action.stop()
      mixer.stopAllAction()
    }
  }, [actions, clipName, mixer])

  // Update pause state and playback speed in-place (preserves exact current animation frame)
  useEffect(() => {
    if (!clipName) return
    const action = actions[clipName]
    if (!action) return
    action.paused = !playing
    action.timeScale = speed
  }, [actions, clipName, playing, speed])

  return (
    <group ref={groupRef}>
      <primitive object={scene} />
    </group>
  )
}

export function Exercise3DViewer({
  exerciseSlug,
  exerciseName,
  primaryMuscles,
  secondaryMuscles,
}: Exercise3DViewerProps) {
  const spec = getAnimationSpec(exerciseSlug)
  const viewerTheme = useDocumentTheme()
  const palette = VIEWER_THEMES[viewerTheme]
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const [assetStatus, setAssetStatus] = useState<'checking' | 'available' | 'missing'>('checking')
  const [playing, setPlaying] = useState(!prefersReducedMotion)
  const [speed, setSpeed] = useState<PlaybackSpeed>(1)
  const [cameraView, setCameraView] = useState<CameraPreset>(spec?.defaultCamera ?? 'front')
  const [replayKey, setReplayKey] = useState(0)

  const webglOk = useMemo(() => hasWebGLSupport(), [])

  // Check honestly whether the licensed GLB asset is installed before mounting WebGL
  useEffect(() => {
    let cancelled = false
    fetch(ATHLETE_GLB_URL, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled) {
          const isBinary = res.ok && !(res.headers.get('content-type') ?? '').includes('text/html')
          setAssetStatus(isBinary ? 'available' : 'missing')
        }
      })
      .catch(() => {
        if (!cancelled) setAssetStatus('missing')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const fallbackView = (
    <div className="space-y-3">
      <div className="relative rounded-xl border border-border-subtle bg-canvas p-5 text-center space-y-3">
        <Badge variant="default" className="mx-auto gap-1.5">
          <Box className="h-3 w-3 text-lime" />
          3D Asset Not Installed
        </Badge>
        <ExerciseVisual muscle={primaryMuscles[0] ?? 'Full Body'} className="h-36 max-w-xs mx-auto" />
        <div className="space-y-1 max-w-md mx-auto">
          <p className="text-xs font-semibold text-primary">
            {webglOk
              ? 'Licensed anatomical GLB model not found yet.'
              : 'WebGL is unavailable on this device.'}
          </p>
          <p className="text-[11px] text-muted leading-relaxed">
            Place a properly licensed rigged GLB at <code className="text-secondary">frontend/public/models/fitus-athlete.glb</code>{' '}
            to activate real skeletal animations for <strong className="text-primary">{exerciseName}</strong>.
            {!spec && ' (No exact animation clip mapped yet for this exercise slug.)'}
          </p>
        </div>
      </div>

      <MuscleHighlightOverlay
        primaryMuscles={primaryMuscles}
        secondaryMuscles={secondaryMuscles}
        breathingCue={spec?.breathingCue}
      />
    </div>
  )

  if (assetStatus === 'checking') {
    return (
      <div className="h-56 animate-pulse rounded-xl border border-border-subtle bg-recessed flex items-center justify-center text-xs text-muted">
        Checking 3D demonstrator asset...
      </div>
    )
  }

  if (!webglOk || assetStatus === 'missing') {
    return fallbackView
  }

  return (
    <div className="space-y-3">
      {!spec && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-accent/35 bg-amber-accent/10 px-3 py-2 text-[11px] text-secondary">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-accent shrink-0" />
          <span>No exact animation clip mapped for this exercise slug yet. Showing static anatomical model.</span>
        </div>
      )}

      <ViewerErrorBoundary fallback={fallbackView}>
        <div className="h-64 w-full overflow-hidden rounded-xl border border-border-subtle bg-canvas">
          <Canvas
            camera={{ position: CAMERA_POSITIONS[cameraView], fov: 36 }}
            gl={{
              antialias: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.02,
            }}
          >
            <color attach="background" args={[palette.background]} />
            <hemisphereLight
              args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]}
            />
            <directionalLight
              position={[3.8, 5.5, 4.2]}
              intensity={palette.keyIntensity}
              color="#FFFFFF"
            />
            <directionalLight
              position={[-4.2, 2.8, 3.0]}
              intensity={palette.fillIntensity}
              color={palette.fillColor}
            />
            <directionalLight
              position={[-2.5, 4.0, -4.5]}
              intensity={palette.rimIntensity}
              color={palette.rimColor}
            />
            <directionalLight
              position={[2.8, 2.2, -3.6]}
              intensity={palette.backFillIntensity}
              color={palette.backFillColor}
            />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
              <circleGeometry args={[1.65, 48]} />
              <meshStandardMaterial color={palette.floorColor} roughness={0.94} metalness={0.0} />
            </mesh>
            <ContactShadows
              position={[0, 0.003, 0]}
              opacity={0.34}
              scale={3.6}
              blur={2.2}
              far={2.4}
              color="#1E293B"
            />
            <Suspense fallback={null}>
              <AthleteModel
                key={replayKey}
                clipName={spec?.clipName ?? null}
                playing={playing}
                speed={speed}
                primaryMuscles={primaryMuscles}
                secondaryMuscles={secondaryMuscles}
                palette={palette}
              />
            </Suspense>
            <CameraRig view={cameraView} />
          </Canvas>
        </div>
      </ViewerErrorBoundary>

      <ExercisePlaybackControls
        playing={playing}
        speed={speed}
        cameraView={cameraView}
        disabled={!spec}
        onTogglePlay={() => setPlaying((p) => !p)}
        onReplay={() => {
          setReplayKey((k) => k + 1)
          setPlaying(true)
        }}
        onSpeedChange={setSpeed}
        onCameraChange={setCameraView}
      />

      <MuscleHighlightOverlay
        primaryMuscles={primaryMuscles}
        secondaryMuscles={secondaryMuscles}
        breathingCue={spec?.breathingCue}
      />
    </div>
  )
}
