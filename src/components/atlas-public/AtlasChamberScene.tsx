import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { ATLAS_PUBLIC_NODES, getAtlasPublicNode, type AtlasPublicNodeId } from "./model";

const PALETTE = {
  void: "#05070a",
  graphite: "#11161c",
  graphiteRaised: "#1a222c",
  silver: "#b8c4d0",
  white: "#eaf5ff",
  cyan: "#6ed7ff",
  blue: "#377dff",
  inactive: "#3f4b58",
};

interface AtlasChamberSceneProps {
  selectedId: AtlasPublicNodeId | null;
  traceMode: boolean;
  reducedMotion: boolean;
  resetSignal: number;
  onSelect: (id: AtlasPublicNodeId) => void;
  onReady: () => void;
}

function CameraController({
  selectedId,
  reducedMotion,
  resetSignal,
}: Pick<AtlasChamberSceneProps, "selectedId" | "reducedMotion" | "resetSignal">) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const desiredPosition = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);
  const lastSelection = useRef<AtlasPublicNodeId | null>(null);
  const lastReset = useRef(resetSignal);

  useFrame((_, rawDelta) => {
    const control = controls.current;
    if (!control) return;
    const delta = Math.min(rawDelta, 0.05);
    const selected = getAtlasPublicNode(selectedId);
    const mobile = size.width < 700;
    const changed = lastSelection.current !== selectedId || lastReset.current !== resetSignal;

    if (selectedId && selected) {
      desiredTarget.set(...selected.position);
      desiredTarget.y += 0.3;
      desiredPosition.set(
        selected.position[0] * 0.48 + (mobile ? 0 : 1.7),
        selected.position[1] + (mobile ? 4.7 : 3.15),
        selected.position[2] + (mobile ? 8.8 : 6.7),
      );
    } else {
      desiredTarget.set(0, 0.35, 0);
      desiredPosition.set(0, mobile ? 7.8 : 6.1, mobile ? 15.8 : 13.2);
    }

    if (changed || !reducedMotion) {
      const easing = reducedMotion ? 1 : 1 - Math.exp(-3.8 * delta);
      camera.position.lerp(desiredPosition, easing);
      control.target.lerp(desiredTarget, easing);
      control.update();
    }

    lastSelection.current = selectedId;
    lastReset.current = resetSignal;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.065}
      enablePan
      panSpeed={0.55}
      rotateSpeed={0.42}
      zoomSpeed={0.7}
      minDistance={6}
      maxDistance={19}
      minPolarAngle={0.62}
      maxPolarAngle={1.33}
      minAzimuthAngle={-0.9}
      maxAzimuthAngle={0.9}
    />
  );
}

function ChamberArchitecture() {
  const panels = useMemo(
    () =>
      Array.from({ length: 14 }, (_, index) => ({
        angle: (index / 14) * Math.PI * 2,
        radius: index % 2 === 0 ? 10.5 : 12,
        height: 2.6 + (index % 4) * 0.65,
      })),
    [],
  );

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-1.28} receiveShadow>
        <circleGeometry args={[18, 64]} />
        <meshStandardMaterial color={PALETTE.graphite} metalness={0.72} roughness={0.42} />
      </mesh>
      {[3.4, 6.8, 10.2, 13.6].map((radius) => (
        <mesh key={radius} rotation-x={Math.PI / 2} position-y={-1.23}>
          <torusGeometry args={[radius, 0.018, 4, 96]} />
          <meshBasicMaterial color={radius === 6.8 ? PALETTE.blue : PALETTE.inactive} transparent opacity={0.52} />
        </mesh>
      ))}
      {panels.map((panel, index) => (
        <mesh
          key={index}
          position={[
            Math.cos(panel.angle) * panel.radius,
            panel.height / 2 - 1.25,
            Math.sin(panel.angle) * panel.radius,
          ]}
          rotation-y={-panel.angle + Math.PI / 2}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[2.25, panel.height, 0.32]} />
          <meshStandardMaterial
            color={index % 3 === 0 ? PALETTE.graphiteRaised : PALETTE.graphite}
            metalness={0.76}
            roughness={0.32}
          />
        </mesh>
      ))}
      <mesh position={[0, 7.5, -9.8]} receiveShadow>
        <boxGeometry args={[17, 9.5, 0.4]} />
        <meshStandardMaterial color={PALETTE.graphite} metalness={0.8} roughness={0.38} />
      </mesh>
      {[-6, -3, 0, 3, 6].map((x) => (
        <mesh key={x} position={[x, 7.5, -9.55]}>
          <boxGeometry args={[0.025, 8.4, 0.025]} />
          <meshBasicMaterial color={PALETTE.blue} transparent opacity={0.22} />
        </mesh>
      ))}
    </group>
  );
}

function AtlasCore({ selected, reducedMotion, onSelect }: { selected: boolean; reducedMotion: boolean; onSelect: () => void }) {
  const group = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);

  useFrame((_, rawDelta) => {
    if (reducedMotion) return;
    const delta = Math.min(rawDelta, 0.05);
    if (group.current) group.current.position.y = 0.18 + Math.sin(performance.now() * 0.0006) * 0.08;
    if (ringA.current) ringA.current.rotation.z += delta * 0.13;
    if (ringB.current) ringB.current.rotation.x -= delta * 0.1;
  });

  return (
    <group ref={group} position={[0, 0.18, 0]}>
      <mesh
        castShadow
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      >
        <cylinderGeometry args={[1.45, 1.85, 4.6, 8, 1, false]} />
        <meshPhysicalMaterial
          color={selected ? PALETTE.silver : PALETTE.graphiteRaised}
          metalness={0.92}
          roughness={0.16}
          clearcoat={0.75}
          clearcoatRoughness={0.18}
          emissive={PALETTE.blue}
          emissiveIntensity={selected ? 0.25 : 0.08}
        />
      </mesh>
      <mesh position-y={0.15}>
        <boxGeometry args={[0.16, 3.25, 1.9]} />
        <meshBasicMaterial color={PALETTE.cyan} transparent opacity={selected ? 0.92 : 0.58} />
      </mesh>
      <mesh ref={ringA} rotation-x={Math.PI / 2}>
        <torusGeometry args={[2.55, 0.035, 8, 96]} />
        <meshBasicMaterial color={PALETTE.cyan} transparent opacity={selected ? 0.95 : 0.55} />
      </mesh>
      <mesh ref={ringB} rotation-y={Math.PI / 2}>
        <torusGeometry args={[3.15, 0.025, 8, 96]} />
        <meshBasicMaterial color={PALETTE.white} transparent opacity={0.28} />
      </mesh>
      <pointLight color={PALETTE.cyan} intensity={selected ? 26 : 13} distance={12} decay={2} />
    </group>
  );
}

function ModuleNode({
  node,
  selected,
  dimmed,
  onSelect,
}: {
  node: (typeof ATLAS_PUBLIC_NODES)[number];
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.05);
    group.current.rotation.y += delta * (selected ? 0.16 : 0.035);
  });

  return (
    <group ref={group} position={[...node.position]}>
      <mesh
        castShadow
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      >
        <cylinderGeometry args={[0.62, 0.78, 1.65, 6]} />
        <meshStandardMaterial
          color={selected ? PALETTE.silver : PALETTE.graphiteRaised}
          metalness={0.84}
          roughness={0.24}
          emissive={selected ? PALETTE.cyan : PALETTE.blue}
          emissiveIntensity={selected ? 0.42 : dimmed ? 0.015 : 0.08}
          transparent
          opacity={dimmed ? 0.48 : 1}
        />
      </mesh>
      <mesh position-y={1.08} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.78, 0.026, 6, 48]} />
        <meshBasicMaterial color={selected ? PALETTE.cyan : PALETTE.inactive} transparent opacity={dimmed ? 0.18 : 0.78} />
      </mesh>
      {selected && <pointLight color={PALETTE.cyan} intensity={8} distance={4.5} decay={2} />}
    </group>
  );
}

function Conduit({
  end,
  active,
  reducedMotion,
  index,
}: {
  end: readonly [number, number, number];
  active: boolean;
  reducedMotion: boolean;
  index: number;
}) {
  const bead = useRef<THREE.Mesh>(null);
  const start = useMemo(() => new THREE.Vector3(0, -0.95, 0), []);
  const finish = useMemo(() => new THREE.Vector3(end[0], -0.94, end[2]), [end]);
  const midpoint = useMemo(() => start.clone().lerp(finish, 0.5), [start, finish]);
  const length = start.distanceTo(finish);
  const angle = Math.atan2(finish.x - start.x, finish.z - start.z);

  useFrame(({ clock }) => {
    if (!bead.current) return;
    const t = reducedMotion ? 0.62 : (clock.elapsedTime * (active ? 0.28 : 0.11) + index * 0.17) % 1;
    bead.current.position.lerpVectors(start, finish, t);
  });

  return (
    <group>
      <mesh position={midpoint} rotation-y={angle} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[active ? 0.035 : 0.018, active ? 0.035 : 0.018, length, 6]} />
        <meshBasicMaterial color={active ? PALETTE.cyan : PALETTE.inactive} transparent opacity={active ? 0.95 : 0.34} />
      </mesh>
      <mesh ref={bead}>
        <sphereGeometry args={[active ? 0.095 : 0.05, 8, 8]} />
        <meshBasicMaterial color={active ? PALETTE.white : PALETTE.blue} transparent opacity={active ? 1 : 0.55} />
      </mesh>
    </group>
  );
}

function SceneContent(props: AtlasChamberSceneProps) {
  useEffect(() => props.onReady(), [props]);
  return (
    <>
      <color attach="background" args={[PALETTE.void]} />
      <fog attach="fog" args={[PALETTE.void, 12, 29]} />
      <ambientLight intensity={0.46} color={PALETTE.silver} />
      <directionalLight position={[5, 10, 7]} intensity={2.1} color={PALETTE.white} castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-8, 4, 4]} intensity={18} color={PALETTE.blue} distance={22} decay={2} />
      <pointLight position={[8, 2, -4]} intensity={13} color={PALETTE.cyan} distance={20} decay={2} />
      <Environment resolution={64}>
        <Lightformer intensity={2.5} color={PALETTE.white} position={[0, 9, 3]} scale={[12, 3, 1]} />
        <Lightformer intensity={1.5} color={PALETTE.cyan} position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 1, 1]} />
        <Lightformer intensity={1.2} color={PALETTE.blue} position={[8, 1, -2]} rotation-y={-Math.PI / 2} scale={[8, 1, 1]} />
      </Environment>
      <ChamberArchitecture />
      {ATLAS_PUBLIC_NODES.map((node, index) => (
        <Conduit
          key={`conduit-${node.id}`}
          end={node.position}
          active={props.traceMode && (props.selectedId === node.id || props.selectedId === "atlas-core")}
          reducedMotion={props.reducedMotion}
          index={index}
        />
      ))}
      <AtlasCore
        selected={props.selectedId === "atlas-core"}
        reducedMotion={props.reducedMotion}
        onSelect={() => props.onSelect("atlas-core")}
      />
      {ATLAS_PUBLIC_NODES.map((node) => (
        <ModuleNode
          key={node.id}
          node={node}
          selected={props.selectedId === node.id}
          dimmed={props.selectedId !== null && props.selectedId !== "atlas-core" && props.selectedId !== node.id}
          onSelect={() => props.onSelect(node.id)}
        />
      ))}
      <CameraController selectedId={props.selectedId} reducedMotion={props.reducedMotion} resetSignal={props.resetSignal} />
    </>
  );
}

export default function AtlasChamberScene(props: AtlasChamberSceneProps) {
  return (
    <Canvas
      className="atlas-chamber-canvas"
      shadows
      dpr={[1, 1.65]}
      camera={{ position: [0, 6.1, 13.2], fov: 42, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      onPointerMissed={() => props.onSelect("atlas-core")}
    >
      <SceneContent {...props} />
    </Canvas>
  );
}