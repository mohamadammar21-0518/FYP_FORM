import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

function Sculpture({ paused }: { paused: boolean }) {
  const rig = useRef<Group>(null);
  useFrame(({ pointer }, delta) => {
    if (paused || !rig.current) return;
    rig.current.rotation.z += Math.min(delta, 0.05) * 0.12;
    rig.current.rotation.y +=
      (pointer.x * 0.32 - rig.current.rotation.y) * 0.055;
    rig.current.rotation.x +=
      (pointer.y * 0.24 - rig.current.rotation.x) * 0.055;
  });
  return (
    <group ref={rig}>
      {[0, 1, 2].map(i => (
        <mesh key={i} rotation={[0.4 + i * 0.45, 0.45 - i * 0.35, i * 1.1]}>
          <torusGeometry
            args={[2.06 + i * 0.095, i === 0 ? 0.046 : 0.019, 12, 128]}
          />
          <meshStandardMaterial
            color={i === 1 ? "#6ae4dc" : "#ffda88"}
            metalness={0.63}
            roughness={0.24}
          />
        </mesh>
      ))}
      {Array.from({ length: 36 }, (_, i) => {
        const a = (i * Math.PI) / 18;
        return (
          <mesh
            key={i}
            position={[
              2.04 * Math.cos(a),
              2.04 * Math.sin(a),
              0.33 * Math.sin(3 * a),
            ]}
            rotation={[a, a, a]}
          >
            <octahedronGeometry args={[i % 6 === 0 ? 0.13 : 0.032]} />
            <meshStandardMaterial
              color="#ffe7aa"
              metalness={0.5}
              roughness={0.2}
            />
          </mesh>
        );
      })}
    </group>
  );
}
export default function Scene({ paused }: { paused: boolean }) {
  return (
    <Canvas
      aria-hidden
      camera={{ position: [0, 0, 6], fov: 46 }}
      dpr={[1, 1.5]}
      frameloop={paused ? "demand" : "always"}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={1.6} />
      <directionalLight position={[3, 4, 4]} intensity={3} />
      <pointLight position={[-3, -2, 2]} intensity={35} color="#6ee9ef" />
      <group scale={[1.57, 1, 1]}>
        <Sculpture paused={paused} />
      </group>
    </Canvas>
  );
}
