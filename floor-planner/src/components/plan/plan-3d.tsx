"use client";

import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CATALOG, isItemType } from "@/lib/plan/catalog";
import { derive } from "@/lib/plan/derive";
import { labelPoints } from "@/lib/plan/diff";
import type { DerivedPlan, FurnitureInfo, Plan } from "@/lib/plan/types";
import type { RoomType } from "@/lib/plan/types";

const FLOOR: Record<RoomType, string> = {
  living: "#e9dcc8",
  kitchen: "#e7ebf2",
  kitchen_living: "#e9dcc8",
  bedroom: "#e6d6bf",
  bathroom: "#dbe9ef",
  hallway: "#e3e1dc",
  study: "#e6d6bf",
  storage: "#e3e1dc",
};

const labelCache = new Map<string, THREE.CanvasTexture>();

function labelTexture(name: string, area: string) {
  const key = `${name}|${area}`;
  const cached = labelCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const scale = 3;
  ctx.font = `600 ${13 * scale}px Geist, system-ui, sans-serif`;
  const w1 = ctx.measureText(name).width;
  ctx.font = `500 ${11 * scale}px "Geist Mono", ui-monospace, monospace`;
  const w2 = ctx.measureText(area).width;
  const width = Math.max(w1, w2) + 28 * scale;
  const height = 44 * scale;
  canvas.width = width;
  canvas.height = height;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.strokeStyle = "rgba(30,40,70,0.12)";
  ctx.lineWidth = scale;
  ctx.beginPath();
  ctx.roundRect(scale, scale, width - 2 * scale, height - 2 * scale, 14 * scale);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#1f2638";
  ctx.font = `600 ${13 * scale}px Geist, system-ui, sans-serif`;
  ctx.fillText(name, width / 2, 19 * scale);
  ctx.fillStyle = "#5b6478";
  ctx.font = `500 ${11 * scale}px "Geist Mono", ui-monospace, monospace`;
  ctx.fillText(area, width / 2, 34 * scale);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  labelCache.set(key, tex);
  return tex;
}

function RoomLabel({ name, area, position }: { name: string; area: number; position: [number, number, number] }) {
  const tex = useMemo(() => labelTexture(name, `${area.toFixed(1)} m²`), [name, area]);
  const aspect = tex.image.width / tex.image.height;
  return (
    <sprite position={position} scale={[0.55 * aspect, 0.55, 1]} renderOrder={10}>
      <spriteMaterial map={tex} depthTest={false} transparent />
    </sprite>
  );
}

const M = 0.01;
const H = 2.4;
const DOOR_H = 2.1;
const SILL = 0.9;
const ACCENT = new THREE.Color("#4f5bd5");

interface Piece {
  key: string;
  wallId: string;
  axis: "h" | "v";
  cx: number;
  cz: number;
  length: number;
  thickness: number;
  y0: number;
  y1: number;
  color: string;
}

function buildPieces(d: DerivedPlan): Piece[] {
  const pieces: Piece[] = [];
  for (const w of d.walls) {
    const ext = w.thickness / 2;
    const openings = d.openings
      .filter((o) => o.wallId === w.id)
      .map((o) => ({ c: o.axis === "h" ? o.x : o.y, width: o.width, type: o.type }))
      .sort((a, b) => a.c - b.c);
    const color = w.exterior ? "#eceef3" : w.loadBearing ? "#e4e6ee" : "#f4f5f8";
    let cursor = w.start - ext;
    const add = (s: number, e: number, y0: number, y1: number, tag: string) => {
      if (e - s < 0.5) return;
      const mid = (s + e) / 2;
      pieces.push({
        key: `${w.id}:${tag}`,
        wallId: w.id,
        axis: w.axis,
        cx: (w.axis === "h" ? mid : w.line) * M,
        cz: (w.axis === "h" ? w.line : mid) * M,
        length: (e - s) * M,
        thickness: w.thickness * M,
        y0,
        y1,
        color,
      });
    };
    openings.forEach((o, i) => {
      const s = o.c - o.width / 2;
      const e = o.c + o.width / 2;
      add(cursor, s, 0, H, `s${i}`);
      if (o.type === "window") {
        add(s, e, 0, SILL, `b${i}`);
        add(s, e, DOOR_H, H, `t${i}`);
      } else add(s, e, DOOR_H, H, `t${i}`);
      cursor = e;
    });
    add(cursor, w.end + ext, 0, H, "end");
  }
  return pieces;
}

const damp = (cur: number, target: number, dt: number, rate = 8) => THREE.MathUtils.damp(cur, target, rate, dt);

function WallPiece({ p, exiting, focusAt, highlighted, reduced }: { p: Piece; exiting?: boolean; focusAt: number; highlighted: boolean; reduced: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const side = useMemo(() => new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.85 }), [p.color]);
  const top = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a3142", roughness: 0.7 }), []);
  const materials = useMemo(() => [side, side, top, side, side, side], [side, top]);
  const base = useMemo(() => new THREE.Color(p.color), [p.color]);
  useEffect(() => () => {
    side.dispose();
    top.dispose();
  }, [side, top]);
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    const height = exiting ? 0.001 : p.y1 - p.y0;
    const sx = p.axis === "h" ? p.length : p.thickness;
    const sz = p.axis === "h" ? p.thickness : p.length;
    const k = reduced ? 1e3 : 7;
    m.position.x = damp(m.position.x, p.cx, dt, k);
    m.position.z = damp(m.position.z, p.cz, dt, k);
    m.scale.x = damp(m.scale.x, sx, dt, k);
    m.scale.z = damp(m.scale.z, sz, dt, k);
    m.scale.y = damp(m.scale.y, height, dt, k);
    m.position.y = p.y0 + m.scale.y / 2;
    const glow = highlighted ? Math.max(0, 1 - (Date.now() - focusAt) / 3200) : 0;
    side.color.copy(base).lerp(ACCENT, glow * 0.75);
    side.emissive.copy(ACCENT).multiplyScalar(glow * 0.25);
  });
  return (
    <mesh
      ref={ref}
      castShadow
      receiveShadow
      material={materials}
      position={[p.cx, p.y0 + 0.001, p.cz]}
      scale={[p.axis === "h" ? p.length : p.thickness, 0.001, p.axis === "h" ? p.thickness : p.length]}
    >
      <boxGeometry />
    </mesh>
  );
}

function Walls({ d, focusAt, changed, reduced }: { d: DerivedPlan; focusAt: number; changed: Set<string>; reduced: boolean }) {
  const pieces = useMemo(() => buildPieces(d), [d]);
  const prev = useRef<Piece[]>(pieces);
  const [exiting, setExiting] = useState<Piece[]>([]);
  useEffect(() => {
    const keys = new Set(pieces.map((p) => p.key));
    const gone = prev.current.filter((p) => !keys.has(p.key));
    prev.current = pieces;
    if (!gone.length) return;
    const raf = requestAnimationFrame(() => setExiting((e) => [...e.filter((x) => !keys.has(x.key)), ...gone]));
    const timer = setTimeout(() => setExiting((e) => e.filter((x) => !gone.includes(x))), 900);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [pieces]);
  return (
    <group>
      {pieces.map((p) => (
        <WallPiece key={p.key} p={p} focusAt={focusAt} highlighted={changed.has(p.wallId)} reduced={reduced} />
      ))}
      {exiting.map((p) => (
        <WallPiece key={`x-${p.key}`} p={p} exiting focusAt={0} highlighted={false} reduced={reduced} />
      ))}
      {d.openings
        .filter((o) => o.type === "window" && o.wallId)
        .map((o) => {
          return (
            <mesh key={o.id} position={[o.x * M, (SILL + DOOR_H) / 2, o.y * M]}>
              <boxGeometry args={[o.axis === "h" ? o.width * M : 0.02, DOOR_H - SILL, o.axis === "h" ? 0.02 : o.width * M]} />
              <meshStandardMaterial color="#bcd3f5" transparent opacity={0.35} roughness={0.1} metalness={0.1} />
            </mesh>
          );
        })}
    </group>
  );
}

function Floors({ d }: { d: DerivedPlan }) {
  const shapes = useMemo(
    () =>
      d.plan.rooms.map((r) => {
        const shape = new THREE.Shape(r.polygon.map(([x, y]) => new THREE.Vector2(x * M, -y * M)));
        return { id: r.id, type: r.type, geometry: new THREE.ShapeGeometry(shape) };
      }),
    [d],
  );
  useEffect(() => () => shapes.forEach((s) => s.geometry.dispose()), [shapes]);
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {shapes.map((s) => (
        <mesh key={s.id} geometry={s.geometry} receiveShadow position={[0, 0, 0.002]}>
          <meshStandardMaterial color={FLOOR[s.type]} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Box({ size, pos, color, cast = true }: { size: [number, number, number]; pos: [number, number, number]; color: string; cast?: boolean }) {
  return (
    <mesh position={pos} castShadow={cast} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  );
}

function FurnitureModel({ type }: { type: string }) {
  const c = isItemType(type) ? CATALOG[type] : { w: 60, d: 60, h: 60, color: "#ddd" };
  const w = c.w * M;
  const d = c.d * M;
  const h = c.h * M;
  const z0 = -d / 2;
  switch (type) {
    case "sofa":
    case "armchair":
      return (
        <group>
          <Box size={[w, 0.42, d]} pos={[0, 0.21, 0]} color={c.color} />
          <Box size={[w, 0.45, 0.2]} pos={[0, 0.62, z0 + 0.1]} color={c.color} />
          <Box size={[0.16, 0.22, d - 0.2]} pos={[-w / 2 + 0.08, 0.53, 0.1]} color={c.color} />
          <Box size={[0.16, 0.22, d - 0.2]} pos={[w / 2 - 0.08, 0.53, 0.1]} color={c.color} />
        </group>
      );
    case "bed_double":
    case "bed_single":
      return (
        <group>
          <Box size={[w, 0.3, d]} pos={[0, 0.15, 0]} color="#d8c3a5" />
          <Box size={[w - 0.04, 0.2, d - 0.08]} pos={[0, 0.4, 0.02]} color="#f7f8fb" />
          <Box size={[w - 0.04, 0.06, d * 0.6]} pos={[0, 0.52, d * 0.18]} color={c.color} />
          <Box size={[w, 0.95, 0.08]} pos={[0, 0.475, z0 + 0.04]} color="#c9b08c" />
          <Box size={[w * 0.38, 0.1, 0.3]} pos={[-w * 0.22, 0.55, z0 + 0.3]} color="#ffffff" />
          {type === "bed_double" && <Box size={[w * 0.38, 0.1, 0.3]} pos={[w * 0.22, 0.55, z0 + 0.3]} color="#ffffff" />}
        </group>
      );
    case "dining_set_4":
    case "dining_set_6": {
      const per = type === "dining_set_4" ? 2 : 3;
      return (
        <group>
          <Box size={[w, 0.04, 0.8]} pos={[0, 0.74, 0]} color={c.color} />
          {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Box key={`${sx}${sz}`} size={[0.05, 0.72, 0.05]} pos={[sx * (w / 2 - 0.06), 0.36, sz * 0.34]} color="#a98a64" />))}
          {[-1, 1].flatMap((side) =>
            Array.from({ length: per }, (_, i) => {
              const x = -w / 2 + ((i + 0.5) * w) / per;
              const z = side * 0.62;
              return (
                <group key={`${side}${i}`} position={[x, 0, z]}>
                  <Box size={[0.42, 0.05, 0.42]} pos={[0, 0.46, 0]} color="#eef1f6" />
                  <Box size={[0.42, 0.45, 0.04]} pos={[0, 0.7, side * 0.19]} color="#eef1f6" />
                  <Box size={[0.36, 0.44, 0.36]} pos={[0, 0.22, 0]} color="#c9cfdb" cast={false} />
                </group>
              );
            }),
          )}
        </group>
      );
    }
    case "tv_unit":
      return (
        <group>
          <Box size={[w, 0.5, d]} pos={[0, 0.25, 0]} color="#e7eaf0" />
          <Box size={[1.3, 0.75, 0.05]} pos={[0, 0.95, z0 + 0.1]} color="#1d2230" />
        </group>
      );
    case "coffee_table":
      return <Box size={[w, 0.06, d]} pos={[0, 0.4, 0]} color={c.color} />;
    case "kitchen_counter":
      return (
        <group>
          <Box size={[w, 0.86, d]} pos={[0, 0.43, 0]} color="#f2f4f8" />
          <Box size={[w + 0.02, 0.04, d + 0.02]} pos={[0, 0.88, 0]} color="#3b4257" />
          <Box size={[w, 0.7, 0.35]} pos={[0, 1.85, z0 + 0.175]} color="#f2f4f8" />
        </group>
      );
    case "bathtub":
      return (
        <group>
          <Box size={[w, h, d]} pos={[0, h / 2, 0]} color="#ffffff" />
          <Box size={[w - 0.12, 0.02, d - 0.12]} pos={[0, h + 0.001, 0]} color="#cfe4f4" cast={false} />
        </group>
      );
    case "shower":
      return (
        <group>
          <Box size={[w, 0.06, d]} pos={[0, 0.03, 0]} color="#ffffff" />
          <mesh position={[0, 1, 0]}>
            <boxGeometry args={[w, 2, d]} />
            <meshStandardMaterial color="#cfe4f4" transparent opacity={0.25} />
          </mesh>
        </group>
      );
    case "plant":
      return (
        <group>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.12, 0.36, 16]} />
            <meshStandardMaterial color="#e8dccb" />
          </mesh>
          <mesh position={[0, 0.75, 0]} castShadow>
            <sphereGeometry args={[0.32, 16, 12]} />
            <meshStandardMaterial color={c.color} roughness={0.9} />
          </mesh>
        </group>
      );
    case "office_chair":
      return (
        <group>
          <Box size={[0.5, 0.08, 0.5]} pos={[0, 0.48, 0]} color="#5b6475" />
          <Box size={[0.48, 0.5, 0.06]} pos={[0, 0.8, z0 + 0.06]} color="#5b6475" />
          <Box size={[0.06, 0.44, 0.06]} pos={[0, 0.22, 0]} color="#3b4257" />
        </group>
      );
    case "desk":
      return (
        <group>
          <Box size={[w, 0.04, d]} pos={[0, 0.74, 0]} color={c.color} />
          <Box size={[0.04, 0.72, d - 0.04]} pos={[-w / 2 + 0.02, 0.36, 0]} color="#a98a64" />
          <Box size={[0.04, 0.72, d - 0.04]} pos={[w / 2 - 0.02, 0.36, 0]} color="#a98a64" />
        </group>
      );
    default:
      return <Box size={[w, h, d]} pos={[0, h / 2, 0]} color={c.color} />;
  }
}

function FurniturePiece({ f, reduced, isNew }: { f: FurnitureInfo; reduced: boolean; isNew: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = reduced ? 1e3 : 6;
    g.position.x = damp(g.position.x, f.x * M, dt, k);
    g.position.z = damp(g.position.z, f.y * M, dt, k);
    g.position.y = damp(g.position.y, 0, dt, k);
    const s = damp(g.scale.x, 1, dt, k);
    g.scale.set(s, s, s);
    g.rotation.y = damp(g.rotation.y, (-f.rotation * Math.PI) / 180, dt, k);
  });
  return (
    <group ref={ref} position={[f.x * M, isNew && !reduced ? 0.9 : 0, f.y * M]} rotation={[0, (-f.rotation * Math.PI) / 180, 0]} scale={isNew && !reduced ? 0.6 : 1}>
      <FurnitureModel type={f.type} />
    </group>
  );
}

const VIEW_DIR = new THREE.Vector3(0.25, 1, 0.62).normalize();

function CameraFit({ w, h }: { w: number; h: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    const aspect = width / Math.max(1, height);
    const half = Math.max(h * 0.8, (w * 0.74) / aspect) + 0.8;
    const dist = half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const target = new THREE.Vector3(w / 2, 0, h / 2);
    camera.position.copy(target).addScaledVector(VIEW_DIR, dist);
    camera.lookAt(target);
    if (controls) {
      controls.target.copy(target);
      controls.update();
    }
  }, [camera, controls, width, height, w, h]);
  return null;
}

function Scene({ plan, focus, changed }: { plan: Plan; focus: { ids: string[]; at: number }; changed: Set<string> }) {
  const d = useMemo(() => derive(plan), [plan]);
  const labels = useMemo(() => labelPoints(d.grid), [d]);
  const [prevPlan, setPrevPlan] = useState(plan);
  const [known, setKnown] = useState<Set<string> | null>(null);
  if (plan !== prevPlan) {
    setKnown(new Set(prevPlan.furniture.map((f) => f.id)));
    setPrevPlan(plan);
  }
  const isNew = (id: string) => !!known && !known.has(id);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const w = plan.width * M;
  const h = plan.height * M;

  return (
    <>
      <ambientLight intensity={0.7} />
      <hemisphereLight args={["#ffffff", "#c8cfe0", 0.6]} />
      <directionalLight
        position={[w * 0.15, 9, h * 1.3]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0004}
        shadow-radius={6}
        target-position={[w / 2, 0, h / 2]}
      />
      <Environment resolution={128}>
        <Lightformer intensity={1.2} position={[0, 6, 4]} scale={[12, 6, 1]} />
        <Lightformer intensity={0.6} color="#dfe5ff" position={[-6, 3, -3]} scale={[8, 4, 1]} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[w / 2, -0.01, h / 2]} receiveShadow>
        <planeGeometry args={[w + 6, h + 6]} />
        <shadowMaterial opacity={0.12} />
      </mesh>
      <ContactShadows position={[w / 2, 0.003, h / 2]} scale={Math.max(w, h) + 2} opacity={0.35} blur={2.4} far={2.6} resolution={1024} />
      <Floors d={d} />
      <Walls d={d} focusAt={focus.at} changed={changed} reduced={reduced} />
      {d.furniture.map((f) => (
        <FurniturePiece key={f.id} f={f} reduced={reduced} isNew={isNew(f.id)} />
      ))}
      {d.rooms.map((r) => {
        const p = labels.get(r.id) ?? r.centroid;
        return <RoomLabel key={r.id} name={r.name} area={r.area} position={[p[0] * M, 1.1, p[1] * M]} />;
      })}
      <CameraFit w={w} h={h} />
      <OrbitControls
        makeDefault
        target={[w / 2, 0, h / 2]}
        enableDamping
        dampingFactor={0.08}
        minDistance={5}
        maxDistance={45}
        maxPolarAngle={Math.PI * 0.44}
        autoRotate={false}
      />
    </>
  );
}

export default function Plan3D({ plan, focus, changed }: { plan: Plan; focus: { ids: string[]; at: number }; changed: Set<string> }) {
  const w = plan.width * M;
  const h = plan.height * M;
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      camera={{ position: [w / 2 + 3.2, 13.5, h + 7.2], fov: 36, near: 0.1, far: 100 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      className="!h-full !w-full"
      aria-label="3D view of the floor plan"
    >
      <Scene plan={plan} focus={focus} changed={changed} />
    </Canvas>
  );
}
