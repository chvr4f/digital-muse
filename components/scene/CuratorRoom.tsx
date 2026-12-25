"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ARTWORKS, getArtworkCanvas } from "@/lib/artworks";
import { world, smoothstep, damp } from "@/lib/world";
import { PAINTING_IMAGES, imageUrl } from "@/lib/customModels";
import { PicturePlaceholder, SectionAssets, useImageTexture } from "./SectionAssets";

/** Aspect (w/h) for an artwork id — the uploaded image's, or the procedural default. */
function artAspect(id: number) {
  return PAINTING_IMAGES[id]?.aspect ?? ARTWORKS[id].aspect;
}

/**
 * The AI curator at work: the pictures drift in disorder, then, as the visitor
 * walks in, hang themselves in three rows, one theme to a row, with a gold
 * thread from each piece to the next. Walking on, the rows lift out of the way.
 */
const ROWS = [
  [0, 1, 2], // open country
  [4, 5, 6, 8], // people, alone in a room
  [7, 3, 9], // sea, gold and haze
];
const CARDS = ROWS.flatMap((ids, row) => ids.map((artId, place) => ({ artId, row, place })));
const CARD_HEIGHT = 1.45;
const CARD_GAP = 0.42;
/** Height of the top row's middle, and from one row to the next. */
const TOP_ROW = 6;
const ROW_STEP = 1.85;
const HANG_Z = -81;
const ROOM_Z = -79;

// scroll windows: hanging the rows (done by the time the camera rests here), and lifting them
const ORGANIZE_START = 0.5;
const ORGANIZE_END = 0.575;
const LIFT_START = 0.615;
const LIFT_END = 0.66;
const LIFT = 6;

function seeded(i: number, salt: number) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// scratch memory for the frame loop
const at = new THREE.Vector3();

type CardData = {
  artId: number;
  row: number;
  width: number;
  scatter: THREE.Vector3;
  hung: THREE.Vector3;
  phase: number;
};

export default function CuratorRoom() {
  const cards = useMemo<CardData[]>(() => {
    const widths = ROWS.map((ids) => ids.map((id) => CARD_HEIGHT * artAspect(id)));
    return CARDS.map(({ artId, row, place }, i) => {
      const inRow = widths[row];
      const rowWidth = inRow.reduce((sum, w) => sum + w, CARD_GAP * (inRow.length - 1));
      const before = inRow.slice(0, place).reduce((sum, w) => sum + w + CARD_GAP, 0);
      return {
        artId,
        row,
        width: inRow[place],
        scatter: new THREE.Vector3(
          (seeded(i, 1) - 0.5) * 16,
          2.2 + seeded(i, 2) * 5.5,
          ROOM_Z + (seeded(i, 3) - 0.5) * 12,
        ),
        hung: new THREE.Vector3(before + inRow[place] / 2 - rowWidth / 2, TOP_ROW - row * ROW_STEP, HANG_Z),
        phase: seeded(i, 4) * Math.PI * 2,
      };
    });
  }, []);

  const groupRefs = useRef<(THREE.Group | null)[]>([]);
  const organizeK = useRef(0);

  // a thread across each gap in a row
  const lineGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    // two points of three numbers for each gap
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((CARDS.length - ROWS.length) * 6), 3));
    return geo;
  }, []);
  const threads = useRef<THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>>(null);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const time = state.clock.elapsedTime;
    const targetK = smoothstep(ORGANIZE_START, ORGANIZE_END, world.progress);
    organizeK.current = damp(organizeK.current, targetK, 4, dt);
    const k = organizeK.current;

    const lines = threads.current;
    if (!lines) return;
    const positions = lines.geometry.attributes.position.array as Float32Array;
    const lift = LIFT * smoothstep(LIFT_START, LIFT_END, world.progress);
    let li = 0;

    for (let i = 0; i < cards.length; i++) {
      const g = groupRefs.current[i];
      if (!g) return;
      const c = cards[i];
      at.lerpVectors(c.scatter, c.hung, k);
      // idle float: strong while scattered, a breath once hung
      const bob = 0.35 * (1 - k * 0.92);
      at.y += Math.sin(time * 0.6 + c.phase) * bob + lift;
      at.x += Math.sin(time * 0.4 + c.phase * 2) * bob * 0.6;
      g.position.copy(at);
      // scattered cards tumble slightly; hung ones face the visitor
      g.rotation.y = (seeded(i, 9) - 0.5) * 1.2 * (1 - k) + Math.sin(time * 0.3 + c.phase) * 0.05 * (1 - k);
      g.rotation.x = (seeded(i, 7) - 0.5) * 0.5 * (1 - k);

      const left = i > 0 && cards[i - 1].row === c.row ? groupRefs.current[i - 1] : null;
      if (!left) continue;
      positions[li++] = left.position.x + cards[i - 1].width / 2 + 0.04;
      positions[li++] = left.position.y;
      positions[li++] = left.position.z;
      positions[li++] = at.x - c.width / 2 - 0.04;
      positions[li++] = at.y;
      positions[li++] = at.z;
    }
    lines.geometry.attributes.position.needsUpdate = true;
    lines.material.opacity = k * k * 0.9;
  });

  return (
    <group>
      {cards.map((c, i) => {
        const h = CARD_HEIGHT;
        const w = c.width;
        return (
          <group key={i} ref={(el) => void (groupRefs.current[i] = el)}>
            <CardPicture artId={c.artId} width={w} height={h} />
            {/* a gold line for a frame */}
            <lineSegments>
              <edgesGeometry args={[new THREE.PlaneGeometry(w + 0.08, h + 0.08)]} />
              <lineBasicMaterial color="#c9a96e" transparent opacity={0.8} toneMapped={false} />
            </lineSegments>
            {/* soft under-glow */}
            <mesh position-z={-0.02}>
              <planeGeometry args={[w + 0.3, h + 0.3]} />
              <meshBasicMaterial
                color="#c9a96e"
                transparent
                opacity={0.06}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}

      <lineSegments ref={threads} geometry={lineGeometry} frustumCulled={false}>
        <lineBasicMaterial
          color="#c9a96e"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </lineSegments>

      {/* the "curator" — a quiet gold core pulsing at the heart of the room */}
      <CuratorCore />
    </group>
  );
}

type CardSize = { width: number; height: number };

/** A card's picture: the uploaded image (loaded with the curator's room), or the procedural canvas. */
function CardPicture({ artId, ...size }: CardSize & { artId: number }) {
  const custom = PAINTING_IMAGES[artId];
  if (!custom) return <CardCanvas artId={artId} {...size} />;
  return (
    <SectionAssets section="curator" fallback={<PicturePlaceholder {...size} />}>
      <CardImage url={imageUrl(custom.file)} {...size} />
    </SectionAssets>
  );
}

function CardImage({ url, ...size }: CardSize & { url: string }) {
  return <CardSurface map={useImageTexture(url)} {...size} />;
}

function CardCanvas({ artId, ...size }: CardSize & { artId: number }) {
  const map = useMemo(() => {
    const texture = new THREE.CanvasTexture(getArtworkCanvas(artId));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [artId]);
  return <CardSurface map={map} {...size} />;
}

function CardSurface({ map, width, height }: CardSize & { map: THREE.Texture }) {
  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={map} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}

function CuratorCore() {
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (core.current) {
      core.current.rotation.y = t * 0.4;
      core.current.rotation.x = t * 0.17;
      const s = 1 + Math.sin(t * 1.4) * 0.06;
      core.current.scale.setScalar(s);
    }
    if (halo.current) halo.current.rotation.z = t * 0.12;
  });
  return (
    <group position={[0, 7.6, -79]}>
      <mesh ref={core}>
        <icosahedronGeometry args={[0.42, 1]} />
        <meshBasicMaterial color="#e8c98a" wireframe toneMapped={false} />
      </mesh>
      <mesh ref={halo} rotation-x={Math.PI / 2.4}>
        <torusGeometry args={[0.85, 0.008, 8, 64]} />
        <meshBasicMaterial color="#c9a96e" transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <pointLight intensity={6} color="#e0b878" distance={12} decay={2} />
    </group>
  );
}
