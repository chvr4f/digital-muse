"use client";

import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ARTWORKS, getArtworkCanvas } from "@/lib/artworks";
import { MEMBERSHIP_MODELS, PAINTING_IMAGES, STORE_MODELS, imageUrl, type CustomModel } from "@/lib/customModels";
import { Plinth } from "./Museum";
import { pictureLight } from "./Paintings";
import UploadedModel from "./UploadedModel";
import { PicturePlaceholder, SectionAssets, useImageTexture } from "./SectionAssets";

/** Which pieces are sold as leaning prints in the store. */
const PRINT_IDS = [1, 4, 6, 9];

/** Store gallery (z −88…−104): leaning framed prints and pedestal editions. */
export function StoreGallery() {
  return (
    <group>
      {/* a shelf rail of leaning prints along the left wall */}
      <mesh position={[-12.6, 2.1, -96]} rotation-z={0}>
        <boxGeometry args={[0.5, 0.06, 12]} />
        <meshStandardMaterial color="#2b2118" roughness={0.5} />
      </mesh>
      {PRINT_IDS.map((id, i) => {
        const aspect = PAINTING_IMAGES[id]?.aspect ?? ARTWORKS[id].aspect;
        const h = 1.7 + (i % 2) * 0.3;
        const w = h * aspect;
        return (
          <group
            key={i}
            position={[-12.45, 2.13 + h / 2 - 0.06, -91.5 - i * 3]}
            rotation-y={Math.PI / 2}
            rotation-x={-0.06}
          >
            <mesh castShadow>
              <boxGeometry args={[w + 0.1, h + 0.1, 0.05]} />
              <meshStandardMaterial color="#1a1712" roughness={0.4} metalness={0.3} />
            </mesh>
            <PrintPicture id={id} width={w} height={h} />
          </group>
        );
      })}

      {/* pedestal editions in the middle of the room — sculpture editions for sale */}
      {[
        { x: 3.5, z: -94, model: STORE_MODELS[0], geo: <dodecahedronGeometry args={[0.42, 0]} /> },
        { x: 5.5, z: -98, model: STORE_MODELS[1], geo: <octahedronGeometry args={[0.45, 0]} /> },
      ].map((p, i) => (
        <PedestalEdition key={i} x={p.x} z={p.z} model={p.model}>
          {p.geo}
        </PedestalEdition>
      ))}
    </group>
  );
}

type PrintSize = { width: number; height: number };

/** A print's picture: the uploaded image (loaded with the store's room), or the procedural canvas. */
function PrintPicture({ id, ...size }: PrintSize & { id: number }) {
  const custom = PAINTING_IMAGES[id];
  if (!custom) return <PrintCanvas id={id} {...size} />;
  return (
    <SectionAssets section="store" fallback={<PicturePlaceholder {...size} z={0.03} />}>
      <PrintImage url={imageUrl(custom.file)} {...size} />
    </SectionAssets>
  );
}

function PrintImage({ url, ...size }: PrintSize & { url: string }) {
  return <PrintSurface map={useImageTexture(url)} {...size} />;
}

function PrintCanvas({ id, ...size }: PrintSize & { id: number }) {
  const map = useMemo(() => {
    const texture = new THREE.CanvasTexture(getArtworkCanvas(id));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [id]);
  return <PrintSurface map={map} {...size} />;
}

function PrintSurface({ map, width, height }: PrintSize & { map: THREE.Texture }) {
  return (
    <mesh position-z={0.03}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={map} roughness={0.85} {...pictureLight(map)} />
    </mesh>
  );
}

function PedestalEdition({
  x,
  z,
  model,
  children,
}: {
  x: number;
  z: number;
  model?: CustomModel | null;
  children: ReactNode;
}) {
  const spotTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 1.6, 0);
    return o;
  }, []);
  return (
    <group position={[x, 0, z]}>
      <Plinth position={[0, 0, 0]} height={1.15} size={0.8} />
      {model ? (
        // a statue edition standing on the plinth (top at y = 1.15)
        <SectionAssets section="store">
          <group position-y={1.15}>
            <UploadedModel model={model} targetSize={1.15} ground />
          </group>
        </SectionAssets>
      ) : (
        <mesh position-y={1.62} castShadow>
          {children}
          <meshPhysicalMaterial color="#d8b478" roughness={0.25} metalness={0.85} />
        </mesh>
      )}
      <primitive object={spotTarget} />
      <spotLight
        position={[0, 5, 1.5]}
        target={spotTarget}
        angle={0.4}
        penumbra={0.7}
        intensity={12}
        color="#ffe0ac"
        distance={9}
        decay={2}
      />
    </group>
  );
}

/**
 * The membership plinths stand towards the far wall: from where the camera rests
 * for this section the trio sits behind and beside the plan cards, not over them.
 * Each plan's plinth from left to right.
 */
const MEMBERSHIP_Z = -118.5;
const TIER_X = [-4.5, 0, 4.5];

/**
 * Membership room (z −104…−122): three lit plinths, one per plan. A gilt statue
 * turns slowly on each (see MEMBERSHIP_MODELS); the floating gold shape stands
 * in until it loads, or for good when a plinth has no statue.
 */
export function MembershipRoom() {
  const shapes = useRef<(THREE.Mesh | null)[]>([]);
  const statues = useRef<(THREE.Group | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    shapes.current.forEach((m, i) => {
      if (!m) return;
      m.rotation.y = t * (0.25 + i * 0.08);
      m.position.y = 2.15 + Math.sin(t * 0.8 + i * 2.1) * 0.08;
    });
    const cam = state.camera.position;
    statues.current.forEach((g, i) => {
      if (!g) return;
      // a statue turns slower than a shape, each from its own angle
      g.rotation.y = t * 0.16 + i * 2.1;
      // the camera walks down the middle of the room, through the centre plinth:
      // dissolve a statue as the camera closes in (whole beyond 2.5 m, gone at 1 m)
      const d = Math.hypot(cam.x - TIER_X[i], cam.y - 2.15, cam.z - MEMBERSHIP_Z);
      const fade = THREE.MathUtils.clamp((d - 1) / 1.5, 0, 1);
      g.visible = fade > 0;
      g.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as THREE.Material;
        if (!material.alphaHash) {
          material.alphaHash = true; // dithered, so no sorting; opacity 1 discards nothing
          material.needsUpdate = true;
        }
        material.opacity = fade;
      });
    });
  });

  const tiers = [
    { x: TIER_X[0], geo: <tetrahedronGeometry args={[0.4, 0]} />, glow: 0.5 },
    { x: TIER_X[1], geo: <icosahedronGeometry args={[0.48, 0]} />, glow: 1 },
    { x: TIER_X[2], geo: <torusKnotGeometry args={[0.3, 0.11, 90, 16]} />, glow: 0.7 },
  ];

  return (
    <group position-z={MEMBERSHIP_Z}>
      {tiers.map((tier, i) => {
        const model = MEMBERSHIP_MODELS[i];
        const shape = (
          <mesh ref={(el) => void (shapes.current[i] = el)} position-y={2.15} castShadow>
            {tier.geo}
            <meshPhysicalMaterial
              color="#e2c088"
              roughness={0.2}
              metalness={0.9}
              emissive="#8a6a34"
              emissiveIntensity={tier.glow * 0.5}
            />
          </mesh>
        );
        return (
          <group key={i} position-x={tier.x}>
            <Plinth position={[0, 0, 0]} height={1.5} size={1} />
            {model ? (
              <SectionAssets section="membership" fallback={shape}>
                {/* the statue stands on the plinth (top at y = 1.5) */}
                <group ref={(el) => void (statues.current[i] = el)} position-y={1.5}>
                  <UploadedModel model={model} targetSize={1.3} ground />
                </group>
              </SectionAssets>
            ) : (
              shape
            )}
            {model ? (
              // from the front and above, so the statue is lit, not lit from inside
              <pointLight position={[0, 3.6, 1.8]} intensity={9 * tier.glow} color="#e0b878" distance={7} decay={2} />
            ) : (
              <pointLight position-y={2.2} intensity={3 * tier.glow} color="#e0b878" distance={6} decay={2} />
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Final room (z −122…−144): a monumental gold ring, doors-are-open moment. */
export function FinalRoom() {
  const ring = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring.current) ring.current.rotation.z = t * 0.05;
    if (inner.current) {
      inner.current.rotation.z = -t * 0.08;
      const mat = inner.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.55 + Math.sin(t * 0.9) * 0.15;
    }
  });

  return (
    <group position={[0, 4.6, -138]}>
      <mesh ref={ring}>
        <torusGeometry args={[3.6, 0.09, 24, 128]} />
        <meshStandardMaterial
          color="#c9a96e"
          roughness={0.25}
          metalness={0.9}
          emissive="#c9a96e"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={inner}>
        <torusGeometry args={[3.1, 0.02, 12, 128]} />
        <meshBasicMaterial color="#f2ddb0" transparent opacity={0.6} toneMapped={false} />
      </mesh>
      {/* glow disc behind the ring */}
      <mesh position-z={-0.6}>
        <circleGeometry args={[3.4, 64]} />
        <meshBasicMaterial
          color="#3a2f1c"
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <pointLight intensity={30} color="#e0b878" distance={26} decay={2} />
    </group>
  );
}
