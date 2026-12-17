import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sparkles } from '@react-three/drei';
import type * as THREE from 'three';

function OrbScene({
  accentColor,
  reducedMotion,
}: {
  accentColor: string;
  reducedMotion: boolean;
}) {
  const coreRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock, pointer }) => {
    const t = clock.getElapsedTime();
    const speed = reducedMotion ? 0.15 : 0.45;
    if (coreRef.current) {
      coreRef.current.rotation.y = t * speed * 0.4 + pointer.x * 0.35;
      coreRef.current.rotation.x = pointer.y * 0.25;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * speed * 0.6;
      ring1Ref.current.rotation.x = Math.PI / 3 + Math.sin(t * 0.4) * 0.1;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * speed * 0.45;
      ring2Ref.current.rotation.y = Math.PI / 4;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x = -Math.PI / 5;
      ring3Ref.current.rotation.z = t * speed * 0.3;
    }
  });

  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 5, 4]} intensity={1.4} color="#ffffff" />
      <pointLight position={[-4, -3, 3]} intensity={1.8} color="#55D6BE" />
      <pointLight position={[3, 2, -3]} intensity={1.4} color={accentColor} />

      <Float
        speed={reducedMotion ? 0.8 : 1.8}
        rotationIntensity={reducedMotion ? 0.1 : 0.35}
        floatIntensity={reducedMotion ? 0.2 : 0.65}
      >
        <group>
          <mesh ref={coreRef}>
            <icosahedronGeometry args={[1.28, 8]} />
            <MeshDistortMaterial
              color={accentColor}
              roughness={0.18}
              metalness={0.72}
              distort={reducedMotion ? 0.08 : 0.24}
              speed={reducedMotion ? 0.8 : 2}
              emissive={accentColor}
              emissiveIntensity={0.22}
            />
          </mesh>

          <mesh ref={ring1Ref}>
            <torusGeometry args={[1.95, 0.032, 24, 120]} />
            <meshStandardMaterial
              color="#55D6BE"
              emissive="#55D6BE"
              emissiveIntensity={0.75}
              metalness={0.6}
              roughness={0.2}
            />
          </mesh>

          <mesh ref={ring2Ref}>
            <torusGeometry args={[2.32, 0.024, 24, 120]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={0.6}
              metalness={0.5}
              roughness={0.25}
            />
          </mesh>

          <mesh ref={ring3Ref}>
            <torusGeometry args={[2.68, 0.016, 16, 100]} />
            <meshStandardMaterial
              color="#B7A5FF"
              emissive="#B7A5FF"
              emissiveIntensity={0.4}
              transparent
              opacity={0.7}
            />
          </mesh>
        </group>
      </Float>

      <Sparkles
        count={reducedMotion ? 18 : 42}
        scale={6.2}
        size={2.2}
        speed={reducedMotion ? 0.15 : 0.45}
        color="#55D6BE"
      />
    </>
  );
}

export default function SubscriptionOrbCanvas({
  accentColor,
  reducedMotion,
}: {
  accentColor: string;
  reducedMotion: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 6.2], fov: 42 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <OrbScene accentColor={accentColor} reducedMotion={reducedMotion} />
    </Canvas>
  );
}

