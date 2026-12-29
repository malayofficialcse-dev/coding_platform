import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/* Local studio lighting: no HDR download, works offline. */
function StudioLight() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const target = generator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      generator.dispose();
    };
  }, [gl, scene]);
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 6, 5]} intensity={2.1} />
      <directionalLight position={[-5, -2, 3]} intensity={0.45} />
    </>
  );
}

function Lacquer({ color, metal = 0.1 }) {
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={metal}
      roughness={0.24}
      clearcoat={1}
      clearcoatRoughness={0.14}
      envMapIntensity={0.42}
    />
  );
}

const extrudeSettings = {
  depth: 0.42,
  bevelEnabled: true,
  bevelThickness: 0.07,
  bevelSize: 0.06,
  bevelSegments: 5,
};

function useExtruded(points) {
  return useMemo(() => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geometry.center();
    return geometry;
  }, [points]);
}

const CHEVRON = [[0.5, 1], [-0.55, 0], [0.5, -1], [0.5, -0.42], [0.06, 0], [0.5, 0.42]];
const SLASH = [[-0.5, -1.2], [-0.06, -1.2], [0.5, 1.2], [0.06, 1.2]];

/* </> — the Code Campus mark. */
function CodeGlyph({ palette }) {
  const chevron = useExtruded(CHEVRON);
  const slash = useExtruded(SLASH);
  const parts = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    parts.current.forEach((mesh, i) => {
      if (mesh) mesh.position.y = Math.sin(t * 1.1 + i * 0.9) * 0.09;
    });
  });
  return (
    <group>
      <mesh ref={(m) => (parts.current[0] = m)} geometry={chevron} position={[-1.35, 0, 0]}>
        <Lacquer color={palette.main} />
      </mesh>
      <mesh ref={(m) => (parts.current[1] = m)} geometry={slash}>
        <Lacquer color={palette.exam} />
      </mesh>
      <mesh ref={(m) => (parts.current[2] = m)} geometry={chevron} position={[1.35, 0, 0]} rotation={[0, 0, Math.PI]}>
        <Lacquer color={palette.main} />
      </mesh>
    </group>
  );
}

function useSlab(w, h, d, r = 0.07) {
  return useMemo(() => new RoundedBoxGeometry(w, h, d, 4, r), [w, h, d, r]);
}

/* Stacked volumes: courses. */
function CourseStack({ palette }) {
  const cover = useSlab(2.5, 0.36, 1.75);
  const pages = useSlab(2.42, 0.24, 1.7, 0.03);
  const group = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current.forEach((g, i) => {
      if (g) g.position.y = -0.85 + i * 0.52 + Math.max(0, Math.sin(t * 0.9 - i * 0.55)) * 0.1 * i;
    });
  });
  const books = [
    { color: palette.course, turn: 0.1 },
    { color: palette.exam, turn: -0.16 },
    { color: palette.code, turn: 0.24 },
    { color: palette.mentor, turn: -0.06 },
  ];
  return (
    <group rotation={[0.42, -0.5, 0]}>
      {books.map((book, i) => (
        <group key={i} ref={(g) => (group.current[i] = g)} rotation={[0, book.turn, 0]}>
          <mesh geometry={cover}><Lacquer color={book.color} /></mesh>
          <mesh geometry={pages} position={[0.09, 0, 0.06]}><Lacquer color="#f6f4ee" /></mesh>
        </group>
      ))}
    </group>
  );
}

/* Stopwatch: exams. */
function Stopwatch({ palette }) {
  const hand = useRef();
  useFrame(({ clock }) => {
    if (hand.current) hand.current.rotation.z = -clock.elapsedTime * 0.8;
  });
  return (
    <group rotation={[0.05, -0.35, 0]}>
      <mesh><torusGeometry args={[1.18, 0.17, 28, 72]} /><Lacquer color={palette.exam} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.12, 1.12, 0.14, 64]} /><Lacquer color={palette.face} /></mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 0.86, Math.cos(a) * 0.86, 0.1]} rotation={[0, 0, -a]}>
            <boxGeometry args={[0.05, i % 3 === 0 ? 0.2 : 0.1, 0.05]} />
            <Lacquer color={palette.ink} />
          </mesh>
        );
      })}
      <group ref={hand} position={[0, 0, 0.17]}>
        <mesh position={[0, 0.34, 0]}><boxGeometry args={[0.08, 0.86, 0.06]} /><Lacquer color={palette.mentor} /></mesh>
      </group>
      <mesh position={[0, 0, 0.17]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.11, 0.11, 0.12, 32]} /><Lacquer color={palette.ink} /></mesh>
      <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.16, 0.16, 0.32, 32]} /><Lacquer color={palette.exam} /></mesh>
      <mesh position={[0, 1.73, 0]}><cylinderGeometry args={[0.27, 0.27, 0.17, 32]} /><Lacquer color={palette.ink} /></mesh>
    </group>
  );
}

/* Linked rings: mentorship. */
function LinkedRings({ palette }) {
  const a = useRef();
  const b = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.5;
    if (a.current) a.current.rotation.y = Math.sin(t) * 0.35;
    if (b.current) b.current.rotation.x = Math.PI / 2 + Math.cos(t) * 0.35;
  });
  return (
    <group rotation={[0.35, 0.3, 0]}>
      <mesh ref={a} position={[-0.58, 0, 0]}><torusGeometry args={[0.95, 0.24, 32, 80]} /><Lacquer color={palette.mentor} /></mesh>
      <mesh ref={b} position={[0.58, 0, 0]}><torusGeometry args={[0.95, 0.24, 32, 80]} /><Lacquer color={palette.exam} /></mesh>
    </group>
  );
}

/* Live columns: analytics and administration. */
function Columns({ palette }) {
  const refs = useRef([]);
  const heights = [0.9, 1.5, 1.1, 2, 2.5];
  const colors = [palette.code, palette.course, palette.mentor, palette.exam, palette.course];
  const column = useSlab(0.42, 1, 0.42, 0.05);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      const h = heights[i] * (1 + Math.sin(clock.elapsedTime * 0.9 + i * 0.8) * 0.1);
      m.scale.y = h;
      m.position.y = -1.15 + h / 2;
    });
  });
  return (
    <group rotation={[0.28, -0.55, 0]}>
      {heights.map((_, i) => (
        <mesh key={i} ref={(m) => (refs.current[i] = m)} geometry={column} position={[(i - 2) * 0.58, 0, 0]}>
          <Lacquer color={colors[i]} />
        </mesh>
      ))}
    </group>
  );
}

const NODES = [[0, 0, 0, 0.5], [-1.3, 0.75, -0.2, 0.31], [1.25, 0.9, 0.2, 0.35], [1.1, -0.95, -0.1, 0.27], [-1.0, -0.95, 0.3, 0.33]];

function Link3D({ to }) {
  const { position, quaternion, length } = useMemo(() => {
    const end = new THREE.Vector3(to[0], to[1], to[2]);
    return {
      length: end.length(),
      position: end.clone().multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().normalize()),
    };
  }, [to]);
  return (
    <mesh position={position} quaternion={quaternion}>
      <cylinderGeometry args={[0.055, 0.055, length, 16]} />
      <Lacquer color="#b9c5d3" metal={0.5} />
    </mesh>
  );
}

/* Connected people: community, messages, profiles. */
function Network({ palette }) {
  const colors = [palette.course, palette.exam, palette.code, palette.mentor, palette.course];
  const group = useRef();
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = Math.sin(clock.elapsedTime * 0.4) * 0.5;
  });
  return (
    <group ref={group}>
      {NODES.slice(1).map((n, i) => <Link3D key={i} to={n} />)}
      {NODES.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 40, 40]} /><Lacquer color={colors[i]} /></mesh>
      ))}
    </group>
  );
}

const EMBLEMS = {
  code: CodeGlyph,
  course: CourseStack,
  exam: Stopwatch,
  mentor: LinkedRings,
  admin: Columns,
  community: Network,
};

/* Eases towards the pointer so the emblem feels held, not spun. */
function PointerRig({ still, children }) {
  const ref = useRef();
  useFrame(({ pointer, clock }, delta) => {
    const g = ref.current;
    if (!g) return;
    const k = still ? 1 : 1 - Math.exp(-delta * 4);
    g.rotation.y += (pointer.x * 0.5 - g.rotation.y) * k;
    g.rotation.x += (-pointer.y * 0.3 - g.rotation.x) * k;
    if (!still) g.position.y = Math.sin(clock.elapsedTime * 0.8) * 0.06;
  });
  return <group ref={ref}>{children}</group>;
}

function readPalette(kind) {
  const css = getComputedStyle(document.documentElement);
  const get = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const resolve = (name, fallback) => {
    // Custom properties can point at other custom properties; let the browser resolve them.
    const probe = document.createElement("i");
    probe.style.color = `var(${name}, ${fallback})`;
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  };
  const palette = {
    course: resolve("--cc-mod-course", "#1746e0"),
    exam: resolve("--cc-accent", "#d98200"),
    code: resolve("--cc-mod-code", "#0b7d70"),
    mentor: resolve("--cc-mod-mentor", "#b8305f"),
    ink: "#0c1a2a",
    face: get("--cc-mode", "") === "dark" ? "#dfe7f0" : "#ffffff",
  };
  palette.main = kind === "code" ? palette.code : palette.course;
  return palette;
}

export default function ModuleScene({ kind = "code", theme, active = true, still = false, zoom = 1, tone }) {
  // `theme` is only here to re-read CSS colours when the user switches theme.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const palette = useMemo(() => readPalette(tone || kind), [kind, theme, tone]);
  const Emblem = EMBLEMS[kind] || CodeGlyph;
  return (
    <Canvas
      flat
      resize={{ offsetSize: true }}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.15, 6.6 / zoom], fov: 34 }}
      frameloop={still ? "demand" : active ? "always" : "never"}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      style={{ pointerEvents: "none" }}
      eventSource={document.getElementById("root")}
      eventPrefix="client"
    >
      <StudioLight />
      <PointerRig still={still}>
        <Emblem palette={palette} />
      </PointerRig>
    </Canvas>
  );
}
