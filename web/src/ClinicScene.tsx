import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Vector3 } from 'three';
import type { NurseAnchor } from '../../contracts/api';

type Point3 = [number, number, number];

interface ClinicSceneProps {
  anchor: NurseAnchor;
  reducedMotion: boolean;
  onFailure: (error: Error) => void;
}

type BoxProps = {
  position: Point3;
  size: Point3;
  color: string;
  roughness?: number;
  metalness?: number;
  opacity?: number;
  emissive?: string;
  emissiveIntensity?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
};

const cameraStops: Record<NurseAnchor, { position: Point3; look: Point3 }> = {
  reception: { position: [0.15, 1.72, 9.4], look: [0.05, 1.52, -0.6] },
  appointments: { position: [3.45, 1.72, 9.05], look: [3.2, 1.52, -0.65] },
  records: { position: [-3.35, 1.72, 8.95], look: [-3.2, 1.5, -0.7] },
  confirmation: { position: [1.35, 1.72, 9.35], look: [1.25, 1.5, -0.65] },
};

function Box({
  position, size, color, roughness = 0.78, metalness = 0, opacity = 1,
  emissive = '#000000', emissiveIntensity = 0, castShadow = true, receiveShadow = true,
}: BoxProps) {
  return (
    <mesh position={position} castShadow={castShadow} receiveShadow={receiveShadow}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        metalness={metalness}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity >= 1}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
      />
    </mesh>
  );
}

function SideWindow() {
  return (
    <group position={[9.23, 2.67, -4.55]}>
      <Box position={[0, 0, 0]} size={[0.035, 1.94, 4.25]} color="#b9d1cf" roughness={0.32} emissive="#b6d2d0" emissiveIntensity={0.16} castShadow={false} />
      {[-2.2, 2.2].map((z) => <Box key={z} position={[0.055, 0, z]} size={[0.11, 2.14, 0.1]} color="#f0ece1" roughness={0.48} />)}
      {[-1.05, 1.05].map((y) => <Box key={y} position={[0.055, y, 0]} size={[0.11, 0.1, 4.35]} color="#f0ece1" roughness={0.48} />)}
      <Box position={[0.055, 0, 0]} size={[0.1, 1.94, 0.045]} color="#eeeade" roughness={0.55} />
      <Box position={[0.055, -1.17, 0]} size={[0.33, 0.1, 4.5]} color="#d9c8ac" roughness={0.5} />
    </group>
  );
}

function ClinicDoor() {
  return (
    <group position={[8.25, 0, -7.7]}>
      <Box position={[0, 1.2, 0]} size={[1.18, 2.38, 0.055]} color="#adc5c1" roughness={0.38} opacity={0.72} castShadow={false} />
      <Box position={[-0.65, 1.23, 0.06]} size={[0.12, 2.55, 0.16]} color="#b9a17f" roughness={0.6} />
      <Box position={[0.65, 1.23, 0.06]} size={[0.12, 2.55, 0.16]} color="#b9a17f" roughness={0.6} />
      <Box position={[0, 2.5, 0.06]} size={[1.42, 0.12, 0.16]} color="#b9a17f" roughness={0.6} />
      <Box position={[0.43, 1.1, 0.1]} size={[0.035, 0.38, 0.07]} color="#8f9992" roughness={0.35} metalness={0.62} />
      <Box position={[-0.42, 1.2, 0.09]} size={[0.025, 2.15, 0.045]} color="#eeeade" roughness={0.56} />
      <Box position={[-0.08, 2.31, 0.09]} size={[0.74, 0.025, 0.045]} color="#eeeade" roughness={0.56} />
      <Box position={[0, 0.07, 0.08]} size={[1.46, 0.1, 0.28]} color="#cdbb9e" roughness={0.54} />
    </group>
  );
}

function Plant({ position, scale = 1 }: { position: Point3; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.27, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.27, 0.21, 0.5, 24]} />
        <meshStandardMaterial color="#b98567" roughness={0.77} />
      </mesh>
      <mesh position={[0, 0.53, 0]}>
        <torusGeometry args={[0.245, 0.025, 8, 24]} />
        <meshStandardMaterial color="#d1a17c" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.91, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.05, 0.78, 10]} />
        <meshStandardMaterial color="#617b61" roughness={0.9} />
      </mesh>
      {Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        const height = 0.85 + (index % 3) * 0.1;
        return (
          <group key={index} position={[Math.cos(angle) * 0.12, height, Math.sin(angle) * 0.12]} rotation={[0.1, angle, -0.48 + (index % 2) * 0.18]}>
            <mesh castShadow scale={[0.13, 0.37 + (index % 3) * 0.04, 0.045]}>
              <sphereGeometry args={[1, 16, 12]} />
              <meshStandardMaterial color={index % 2 ? '#6d9277' : '#829b78'} roughness={0.88} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function WindowBay({ x }: { x: number }) {
  return (
    <group position={[x, 2.67, -7.68]}>
      <Box position={[0, 0, -0.025]} size={[3.72, 2.18, 0.08]} color="#c8aa82" roughness={0.6} />
      <Box position={[0, 0, 0.035]} size={[3.46, 1.92, 0.025]} color="#b9d1cf" roughness={0.32} emissive="#b6d2d0" emissiveIntensity={0.16} castShadow={false} />
      <Box position={[-1.76, 0, 0.09]} size={[0.095, 2.1, 0.1]} color="#f0ece1" roughness={0.48} />
      <Box position={[1.76, 0, 0.09]} size={[0.095, 2.1, 0.1]} color="#f0ece1" roughness={0.48} />
      <Box position={[0, 1.05, 0.09]} size={[3.6, 0.095, 0.1]} color="#f0ece1" roughness={0.48} />
      <Box position={[0, -1.05, 0.09]} size={[3.6, 0.11, 0.15]} color="#d7c6a9" roughness={0.55} />
      <Box position={[0, 0, 0.105]} size={[0.045, 1.92, 0.08]} color="#eeeade" roughness={0.55} />
      <Box position={[0, 0, 0.105]} size={[3.46, 0.045, 0.08]} color="#eeeade" roughness={0.55} />
      <Box position={[0, -1.17, 0.1]} size={[3.8, 0.1, 0.33]} color="#d9c8ac" roughness={0.5} />
      <Box position={[0, -0.5, -0.005]} size={[3.38, 0.84, 0.015]} color="#dce8df" roughness={0.95} opacity={0.34} castShadow={false} />
    </group>
  );
}

function WaitingChair({ position, rotation = 0 }: { position: Point3; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Box position={[0, 0.48, 0]} size={[0.76, 0.15, 0.7]} color="#839a91" roughness={0.82} />
      <Box position={[0, 0.87, -0.27]} size={[0.76, 0.67, 0.14]} color="#81978e" roughness={0.84} />
      <Box position={[-0.4, 0.67, 0.03]} size={[0.09, 0.12, 0.68]} color="#b29a79" roughness={0.7} />
      <Box position={[0.4, 0.67, 0.03]} size={[0.09, 0.12, 0.68]} color="#b29a79" roughness={0.7} />
      {[-0.3, 0.3].map((x) => [-0.27, 0.27].map((z) => (
        <Box key={`${x}-${z}`} position={[x, 0.23, z]} size={[0.035, 0.45, 0.035]} color="#89958f" roughness={0.42} metalness={0.5} />
      )))}
    </group>
  );
}

function ReceptionCounter() {
  return (
    <group position={[0, 0, -0.95]}>
      <Box position={[0, 0.49, 0]} size={[3.65, 0.98, 0.78]} color="#b78e67" roughness={0.78} />
      <Box position={[0, 1.02, -0.025]} size={[3.9, 0.12, 0.98]} color="#e3ddd0" roughness={0.38} />
      <Box position={[0, 0.5, 0.405]} size={[3.25, 0.72, 0.045]} color="#a77c59" roughness={0.74} />
      {Array.from({ length: 21 }, (_, index) => (
        <Box key={index} position={[-1.52 + index * 0.152, 0.5, 0.435]} size={[0.035, 0.69, 0.035]} color={index % 3 ? '#c39a70' : '#d0a77c'} roughness={0.68} />
      ))}
      <Box position={[0, 0.13, 0.39]} size={[3.2, 0.12, 0.08]} color="#8f765c" roughness={0.68} />
      <Box position={[0.7, 1.28, -0.23]} size={[0.62, 0.42, 0.07]} color="#495d59" roughness={0.46} metalness={0.15} />
      <Box position={[0.7, 1.29, -0.185]} size={[0.53, 0.33, 0.015]} color="#c6d6d1" roughness={0.4} emissive="#b8d5d0" emissiveIntensity={0.08} castShadow={false} />
      <Box position={[0.7, 1.055, -0.23]} size={[0.12, 0.07, 0.12]} color="#9b9b8c" roughness={0.45} metalness={0.5} />
      <Box position={[-1.22, 1.13, -0.15]} size={[0.2, 0.11, 0.2]} color="#8eaa8b" roughness={0.88} />
      <Box position={[-1.22, 1.25, -0.15]} size={[0.11, 0.17, 0.11]} color="#789375" roughness={0.88} />
    </group>
  );
}

function RecordsWall() {
  return (
    <group position={[-5.65, 0, -6.92]}>
      <Box position={[0, 1.32, 0]} size={[3.5, 2.64, 0.62]} color="#b18b67" roughness={0.82} />
      <Box position={[0, 2.72, 0.02]} size={[3.62, 0.12, 0.72]} color="#dac4a1" roughness={0.62} />
      {[-0.9, 0, 0.9].map((x) => (
        <group key={x}>
          <Box position={[x, 1.55, 0.34]} size={[0.035, 1.96, 0.06]} color="#d4b895" roughness={0.7} />
          {[0.74, 1.4, 2.06].map((y) => (
            <Box key={y} position={[x, y, 0.19]} size={[0.82, 0.045, 0.56]} color="#dec7a4" roughness={0.7} />
          ))}
          {[0.92, 1.58, 2.24].map((y, row) => (
            <group key={y} position={[x, y, 0.42]}>
              {[-0.23, 0, 0.23].map((offset, index) => (
                <Box key={offset} position={[offset, 0.12, 0]} size={[0.15, 0.24 + ((row + index) % 2) * 0.05, 0.22]} color={['#d7c6a8', '#96aea3', '#e7dfd1'][(row + index) % 3]} roughness={0.86} />
              ))}
            </group>
          ))}
        </group>
      ))}
      <Box position={[0, 0.25, 0.35]} size={[3.48, 0.16, 0.08]} color="#876e57" roughness={0.6} metalness={0.12} />
    </group>
  );
}

function ConsultationArea() {
  return (
    <group position={[4.65, 0, -3.2]}>
      <Box position={[0, 0.77, 0]} size={[1.9, 0.1, 1.16]} color="#d9cfbd" roughness={0.42} />
      <Box position={[-0.76, 0.38, -0.39]} size={[0.07, 0.72, 0.07]} color="#9b8c76" roughness={0.56} metalness={0.28} />
      <Box position={[0.76, 0.38, -0.39]} size={[0.07, 0.72, 0.07]} color="#9b8c76" roughness={0.56} metalness={0.28} />
      <Box position={[-0.76, 0.38, 0.39]} size={[0.07, 0.72, 0.07]} color="#9b8c76" roughness={0.56} metalness={0.28} />
      <Box position={[0.76, 0.38, 0.39]} size={[0.07, 0.72, 0.07]} color="#9b8c76" roughness={0.56} metalness={0.28} />
      <WaitingChair position={[0, 0, 1.2]} rotation={Math.PI} />
      <WaitingChair position={[0, 0, -1.15]} />
    </group>
  );
}

function Room({ anchor, reducedMotion, onFailure }: ClinicSceneProps) {
  const camera = useThree((state) => state.camera);
  const lookTarget = useRef(new Vector3(...cameraStops.reception.look));
  const nextLookTarget = useRef(new Vector3(...cameraStops.reception.look));
  const nextCameraPosition = useRef(new Vector3(...cameraStops.reception.position));
  const destination = cameraStops[anchor];

  useFrame((_, delta) => {
    const ease = reducedMotion ? 1 : 1 - Math.exp(-delta * 4.6);
    nextCameraPosition.current.set(...destination.position);
    nextLookTarget.current.set(...destination.look);
    camera.position.lerp(nextCameraPosition.current, ease);
    lookTarget.current.lerp(nextLookTarget.current, ease);
    camera.lookAt(lookTarget.current);
  });

  return (
    <>
      <color attach="background" args={['#e9eee8']} />
      <fog attach="fog" args={['#e9eee8', 17, 34]} />
      <hemisphereLight args={['#f7f5ec', '#a8a99a', 1.05]} />
      <ambientLight intensity={0.48} />
      <directionalLight position={[-5, 8, 5]} intensity={1.85} color="#fff4dd" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={10} shadow-camera-bottom={-10} />
      <pointLight position={[-5, 3.2, -5.8]} intensity={1.15} distance={10} color="#d6ece6" />
      <pointLight position={[5, 3.2, -5.8]} intensity={0.95} distance={10} color="#fff0d6" />
      <WebGLContextMonitor onFailure={onFailure} />

      <mesh position={[0, -0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[21, 18]} />
        <meshStandardMaterial color="#d7d0c3" roughness={0.46} metalness={0.03} />
      </mesh>
      {Array.from({ length: 9 }, (_, index) => (
        <Box key={`tile-x-${index}`} position={[-8 + index * 2, -0.06, 0]} size={[0.012, 0.008, 17.8]} color="#c9c2b5" roughness={0.86} castShadow={false} />
      ))}
      {Array.from({ length: 7 }, (_, index) => (
        <Box key={`tile-z-${index}`} position={[0, -0.06, -7 + index * 2.2]} size={[20.8, 0.008, 0.012]} color="#c9c2b5" roughness={0.86} castShadow={false} />
      ))}

      <Box position={[0, 2.05, -7.92]} size={[19, 4.1, 0.24]} color="#eeeae0" roughness={0.94} />
      <Box position={[-9.32, 2.05, 0]} size={[0.24, 4.1, 16]} color="#e8e4da" roughness={0.94} />
      <Box position={[9.32, 2.05, 0]} size={[0.24, 4.1, 16]} color="#e8e4da" roughness={0.94} />
      <Box position={[0, 4.02, 0]} size={[18.8, 0.14, 15.8]} color="#f4f1e9" roughness={0.94} />
      <Box position={[0, 0.12, -7.74]} size={[18.5, 0.2, 0.12]} color="#d0c3ac" roughness={0.7} />
      <Box position={[-9.16, 0.12, 0]} size={[0.12, 0.2, 15.5]} color="#d0c3ac" roughness={0.7} />
      <Box position={[9.16, 0.12, 0]} size={[0.12, 0.2, 15.5]} color="#d0c3ac" roughness={0.7} />

      {[-5.6, -1.9, 1.9, 5.6].map((z) => (
        <Box key={z} position={[0, 3.84, z]} size={[18.4, 0.11, 0.16]} color="#ded9ce" roughness={0.8} />
      ))}
      {[-6.3, 0, 6.3].map((x) => (
        <group key={x}>
          <Box position={[x, 3.72, -2]} size={[1.35, 0.035, 0.46]} color="#eee8d8" roughness={0.34} emissive="#f6e8c9" emissiveIntensity={0.36} castShadow={false} />
          <Box position={[x, 3.76, -2]} size={[1.45, 0.045, 0.52]} color="#b9b4a9" roughness={0.4} metalness={0.38} castShadow={false} />
        </group>
      ))}

      <WindowBay x={-5.15} />
      <WindowBay x={5.15} />
      <SideWindow />
      <ClinicDoor />
      <group position={[0, 2.75, -7.72]}>
        <Box position={[0, 0, 0]} size={[2.2, 0.83, 0.13]} color="#d8d1c3" roughness={0.66} />
        <Box position={[0, 0, 0.08]} size={[1.72, 0.06, 0.04]} color="#47877c" roughness={0.62} />
        <Box position={[-0.68, 0, 0.085]} size={[0.08, 0.42, 0.05]} color="#47877c" roughness={0.62} />
        <Box position={[-0.68, 0, 0.116]} size={[0.32, 0.075, 0.025]} color="#f4f0e5" roughness={0.65} />
        <Box position={[-0.68, 0, 0.116]} size={[0.075, 0.32, 0.025]} color="#f4f0e5" roughness={0.65} />
      </group>

      <ReceptionCounter />
      <RecordsWall />
      <ConsultationArea />
      <Plant position={[-7.7, 0, -0.4]} scale={1.34} />
      <Plant position={[8.15, 0, 0.3]} scale={1.42} />
      <WaitingChair position={[-5.75, 0, 1.2]} rotation={0.12} />
      <WaitingChair position={[-4.55, 0, 1.38]} rotation={-0.08} />
      <WaitingChair position={[-3.35, 0, 1.2]} rotation={0.08} />
      <Box position={[-4.55, 0.42, -0.25]} size={[1.35, 0.07, 0.62]} color="#d8d0c2" roughness={0.42} />
      <Box position={[-4.55, 0.22, -0.25]} size={[0.07, 0.4, 0.07]} color="#998b75" roughness={0.58} metalness={0.2} />
      <Box position={[-4.55, 0.22, 0.03]} size={[0.07, 0.4, 0.07]} color="#998b75" roughness={0.58} metalness={0.2} />

      <group position={[3.05, 2.55, -7.72]}>
        <Box position={[0, 0, 0]} size={[2.7, 1.45, 0.14]} color="#c7aa83" roughness={0.65} />
        <Box position={[0, 0, 0.08]} size={[2.48, 1.23, 0.025]} color="#e6e9df" roughness={0.88} />
        <Box position={[0, 0.42, 0.105]} size={[2.18, 0.035, 0.025]} color="#71968a" roughness={0.8} />
        {[-0.72, 0, 0.72].map((x, index) => (
          <group key={x}>
            <Box position={[x, 0.05, 0.11]} size={[0.04, 0.61, 0.025]} color="#c7b89d" roughness={0.84} />
            <Box position={[x + 0.18, 0.15 - index * 0.12, 0.115]} size={[0.28, 0.13, 0.03]} color={index === 1 ? '#82a79a' : '#d6c6a9'} roughness={0.84} />
          </group>
        ))}
      </group>

      <group position={[1.95, 0, -2.6]}>
        <Box position={[0, 1.22, 0]} size={[0.055, 2.42, 2.8]} color="#a7b3aa" roughness={0.48} metalness={0.38} />
        <Box position={[0, 2.35, 0]} size={[0.045, 0.08, 2.8]} color="#95a49c" roughness={0.45} metalness={0.44} />
        <Box position={[0, 1.18, 0]} size={[0.025, 2.18, 2.66]} color="#c4d9d4" roughness={0.28} opacity={0.22} castShadow={false} />
        <Box position={[0.12, 0.13, 0]} size={[0.24, 0.16, 2.86]} color="#b29c7b" roughness={0.68} />
      </group>
      <group position={[-1.9, 0, -3.6]}>
        <Box position={[0, 1.2, 0]} size={[2.2, 0.045, 0.045]} color="#9ca9a2" roughness={0.45} metalness={0.45} />
        <Box position={[0, 1.2, 0.85]} size={[2.2, 0.045, 0.045]} color="#9ca9a2" roughness={0.45} metalness={0.45} />
        <Box position={[-1.08, 1.2, 0.42]} size={[0.045, 2.4, 0.9]} color="#9ca9a2" roughness={0.45} metalness={0.45} />
        <Box position={[1.08, 1.2, 0.42]} size={[0.045, 2.4, 0.9]} color="#9ca9a2" roughness={0.45} metalness={0.45} />
        <Box position={[0, 1.2, 0.42]} size={[2.1, 2.25, 0.02]} color="#d7e5df" roughness={0.35} opacity={0.16} castShadow={false} />
      </group>

    </>
  );
}

function WebGLContextMonitor({ onFailure }: { onFailure: (error: Error) => void }) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const handleContextLost = () => onFailure(new Error('The 3D graphics context was lost.'));
    gl.domElement.addEventListener('webglcontextlost', handleContextLost);
    return () => gl.domElement.removeEventListener('webglcontextlost', handleContextLost);
  }, [gl, onFailure]);

  return null;
}

export default function ClinicScene(props: ClinicSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: cameraStops.reception.position, fov: 48, near: 0.1, far: 45 }}
      gl={{ antialias: true, alpha: false }}
      fallback={<span>3D graphics are unavailable. Switch to Simple view to continue.</span>}
      aria-label="A calm, modern clinic with reception, appointment and records areas"
    >
      <Room {...props} />
    </Canvas>
  );
}
