import { ContactShadows } from '@react-three/drei';

interface LightsProps {
  shadowY?: number;
}

export function Lights({ shadowY = -1.18 }: LightsProps) {
  return (
    <>
      <ambientLight intensity={0.28} color="#d6c5d0" />
      <hemisphereLight args={['#9fb6ff', '#2a0b14', 0.35]} />
      <directionalLight
        position={[-4.5, 6.2, 4.0]}
        intensity={1.85}
        color="#9fb6ff"
      />
      <directionalLight
        position={[4.6, 2.2, -4.4]}
        intensity={3.4}
        color="#E0182D"
      />
      <pointLight
        position={[1.8, 0.7, -1.6]}
        intensity={2.4}
        distance={11}
        color="#E0182D"
      />
      <ContactShadows
        position={[0, shadowY, 0]}
        opacity={0.8}
        scale={11}
        blur={2.1}
        far={2.8}
        resolution={256}
        frames={Infinity}
        color="#090909"
      />
    </>
  );
}
