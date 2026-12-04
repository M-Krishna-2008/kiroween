import { Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { withBase } from '../../config/paths';
import { Hand } from './Hand';
import type { HandDebugValues, HandMotionState, PointerState } from './handTypes';
import { Lights } from './Lights';

// Preload optimized meshopt hand model as soon as the 3D chunk hydrates
useGLTF.preload(withBase('/models/hand.glb'), false, true);

interface HeroCanvas3DProps {
  heroInView: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDebug: boolean;
  reducedMotion: boolean;
  debugValues: HandDebugValues;
  motionRef: React.MutableRefObject<HandMotionState>;
  pointerRef: React.MutableRefObject<PointerState>;
  rendererRef: React.MutableRefObject<THREE.WebGLRenderer | null>;
  onReady: () => void;
}

export function HeroCanvas3D({
  heroInView,
  isMobile,
  isTablet,
  isDebug,
  reducedMotion,
  debugValues,
  motionRef,
  pointerRef,
  rendererRef,
  onReady,
}: HeroCanvas3DProps) {
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const cleanupContextLossRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const syncVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      cleanupContextLossRef.current?.();
      cleanupContextLossRef.current = null;
    };
  }, []);

  return (
    <Canvas
      frameloop={heroInView && !tabHidden ? 'always' : 'demand'}
      dpr={isMobile ? [1, 1.25] : [1, 1.5]}
      camera={{ position: [0, 0.45, 5.6], fov: 36, near: 0.1, far: 40 }}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      onCreated={({ gl }) => {
        rendererRef.current = gl;
        cleanupContextLossRef.current?.();
        const canvasEl = gl.domElement;
        const onContextLost = (e: Event) => {
          e.preventDefault();
        };
        canvasEl.addEventListener('webglcontextlost', onContextLost);
        cleanupContextLossRef.current = () => {
          canvasEl.removeEventListener('webglcontextlost', onContextLost);
        };
      }}
    >
      <Lights shadowY={debugValues.posY - 0.12} />
      <Suspense fallback={null}>
        <Hand
          motionRef={motionRef}
          pointerRef={pointerRef}
          reducedMotion={reducedMotion}
          isMobile={isMobile}
          isTablet={isTablet}
          isDebug={isDebug}
          debugValues={debugValues}
          onReady={onReady}
        />
      </Suspense>
      {isDebug && <OrbitControls makeDefault enableDamping />}
    </Canvas>
  );
}
