import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { withBase } from '../../config/paths';
import {
  HAND_DEFAULTS,
  type HandDebugValues,
  type HandMotionState,
  type PointerState,
} from './handTypes';

interface HandProps {
  motionRef: React.MutableRefObject<HandMotionState>;
  pointerRef: React.MutableRefObject<PointerState>;
  reducedMotion: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDebug: boolean;
  debugValues?: HandDebugValues;
  onReady?: () => void;
}

export function Hand({
  motionRef,
  pointerRef,
  reducedMotion,
  isMobile,
  isTablet,
  isDebug,
  debugValues = HAND_DEFAULTS,
  onReady,
}: HandProps) {
  const { scene, animations } = useGLTF(withBase('/models/hand.glb'), false, true);
  const { viewport } = useThree();

  const crawlGroupRef = useRef<THREE.Group>(null);
  const proceduralGroupRef = useRef<THREE.Group>(null);
  const pointerGroupRef = useRef<THREE.Group>(null);
  const modelRootRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  const mixerTimeScaleRef = useRef(1);
  const crawlPhaseRef = useRef(0);
  const currentTiltRef = useRef({ rx: 0, ry: 0 });
  const readyFiredRef = useRef(false);

  // Start the baked animation clip using an effect-owned THREE.AnimationMixer
  useEffect(() => {
    const root = modelRootRef.current;
    let mixer: THREE.AnimationMixer | null = null;

    if (root && animations.length > 0) {
      mixer = new THREE.AnimationMixer(root);
      const clip = animations.find((c) => c.name === 'Animation') ?? animations[0];
      const clipAction = mixer.clipAction(clip);
      clipAction.reset();
      clipAction.setLoop(THREE.LoopRepeat, Infinity);
      clipAction.play();
      mixerRef.current = mixer;
    }

    mixerTimeScaleRef.current = reducedMotion ? 0.15 : debugValues.animSpeed;

    if (!readyFiredRef.current) {
      readyFiredRef.current = true;
      onReady?.();
    }

    return () => {
      mixer?.stopAllAction();
      if (root) mixer?.uncacheRoot(root);
      mixerRef.current = null;
    };
  }, [animations, onReady, reducedMotion, debugValues.animSpeed]);

  // Dispose geometries, materials, and textures on unmount
  useEffect(() => {
    return () => {
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          for (const mat of materials) {
            if (!mat) continue;
            for (const value of Object.values(mat)) {
              if (value && (value as THREE.Texture).isTexture) {
                (value as THREE.Texture).dispose();
              }
            }
            mat.dispose();
          }
        }
      });
    };
  }, [scene]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const state = motionRef.current;

    const crawlGroup = crawlGroupRef.current;
    const proceduralGroup = proceduralGroupRef.current;
    const pointerGroup = pointerGroupRef.current;
    if (!crawlGroup || !proceduralGroup || !pointerGroup) return;

    // Responsive screen-space target anchors
    const startFrac = isMobile ? 1.18 : 1.12;
    const endFrac = isMobile ? 0.5 : isTablet ? 0.2 : 0.22;
    const screenFrac =
      startFrac + (endFrac - startFrac) * state.crawlProgress;
    const targetWorldX =
      (screenFrac - 0.5) * viewport.width + debugValues.posXOffset;

    const responsiveYOffset = isMobile ? -0.35 : isTablet ? -0.1 : 0;
    const responsiveScaleFactor = isMobile ? 0.62 : isTablet ? 0.84 : 1.0;

    // Target height ~35-40vh on desktop (viewport.height * 0.37)
    const baseHeightScale = (viewport.height / 3.64) * debugValues.scale * responsiveScaleFactor;

    crawlGroup.position.set(
      targetWorldX,
      debugValues.posY + responsiveYOffset,
      debugValues.posZ
    );
    crawlGroup.scale.setScalar(baseHeightScale);

    // Procedural body bob and roll driven by horizontal crawl velocity
    const speedFactor = reducedMotion ? 0 : Math.min(1.4, state.crawlVelocity);
    if (speedFactor > 0.01) {
      crawlPhaseRef.current += delta * (5.2 + speedFactor * 6.5);
    }

    const bobAmp = 0.085 * speedFactor;
    const rollAmp = 0.14 * speedFactor;
    const pitchAmp = 0.05 * speedFactor;

    const targetBob = Math.abs(Math.sin(crawlPhaseRef.current)) * bobAmp;
    const targetRoll = Math.sin(crawlPhaseRef.current) * rollAmp;
    const targetPitch = Math.cos(crawlPhaseRef.current * 2) * pitchAmp;

    const twitchLift = state.twitchBoost * 0.04;
    const twitchRoll = state.twitchBoost * 0.06;

    proceduralGroup.position.y = THREE.MathUtils.lerp(
      proceduralGroup.position.y,
      targetBob + twitchLift,
      0.2
    );
    proceduralGroup.rotation.z = THREE.MathUtils.lerp(
      proceduralGroup.rotation.z,
      targetRoll + twitchRoll,
      0.2
    );
    proceduralGroup.rotation.x = THREE.MathUtils.lerp(
      proceduralGroup.rotation.x,
      targetPitch,
      0.2
    );

    // Pointer follow rotation after timeline finishes (disabled in reduced motion or debug)
    const allowCursorFollow = state.isComplete && !reducedMotion && !isDebug;
    const targetPointerRx =
      allowCursorFollow && pointerRef.current.active
        ? -pointerRef.current.y * 0.08
        : 0;
    const targetPointerRy =
      allowCursorFollow && pointerRef.current.active
        ? pointerRef.current.x * 0.12
        : 0;

    currentTiltRef.current.rx = THREE.MathUtils.lerp(
      currentTiltRef.current.rx,
      targetPointerRx,
      1 - Math.exp(-5 * delta)
    );
    currentTiltRef.current.ry = THREE.MathUtils.lerp(
      currentTiltRef.current.ry,
      targetPointerRy,
      1 - Math.exp(-5 * delta)
    );
    pointerGroup.rotation.x = currentTiltRef.current.rx;
    pointerGroup.rotation.y = currentTiltRef.current.ry;

    // Advance baked animation clip at smoothed target timeScale
    const targetScale = isDebug
      ? debugValues.animSpeed
      : reducedMotion
        ? 0.12
        : Math.max(0.1, state.animTimeScale + state.twitchBoost * 0.95);
    mixerTimeScaleRef.current = THREE.MathUtils.lerp(
      mixerTimeScaleRef.current,
      targetScale,
      0.18
    );
    mixerRef.current?.update(delta * mixerTimeScaleRef.current);
  });

  return (
    <group ref={crawlGroupRef}>
      <group ref={proceduralGroupRef}>
        <group ref={pointerGroupRef}>
          <group
            ref={modelRootRef}
            rotation={[
              THREE.MathUtils.degToRad(debugValues.rotXDeg),
              THREE.MathUtils.degToRad(debugValues.rotYDeg),
              THREE.MathUtils.degToRad(debugValues.rotZDeg),
            ]}
          >
            <primitive object={scene} />
          </group>
        </group>
      </group>
    </group>
  );
}
