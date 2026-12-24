"use client";

import { Suspense, use, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { drawLettering, loadFonts } from "@/components/museum/lettering";
import { Environment, Lightformer } from "@react-three/drei";
import { ROOM, SLOTS, pictureSize, type RoomStyle } from "@/lib/room";
import { frameGoldMaterial, frameMaterial, useShadowTexture } from "@/components/scene/Paintings";
import { PicturePlaceholder, useImageTexture } from "@/components/scene/SectionAssets";
import { LOOKS, getSurfaces, trim, type Look } from "./looks";

/** One picture to hang: an image and the slot it goes in. */
export type RoomPictureData = {
  id: string;
  url: string;
  /** width ÷ height of the image */
  aspect: number;
  slot: number;
  widthCm?: number | null;
  heightCm?: number | null;
  /** What the label beside it says, as in a museum: the title, then the year and medium. Without one the label stays blank. */
  label?: { title: string; line: string | null };
};

/** The wall label: a card beside the frame's lower right corner. */
const PLATE = { width: 0.4, height: 0.18 };
/** Label print is read from a step away, so it gets far more pixels per metre than wall lettering. */
const PLATE_PPM = 1400;

/** The label's printing, laid on the card. */
function PlateText({ title, line }: { title: string; line: string | null }) {
  const fonts = use(loadFonts());
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  const { texture, height, width } = useMemo(() => {
    const w = PLATE.width - 0.06;
    const { canvas, height: h } = drawLettering(
      [
        { text: title, font: "display", italic: true, size: 0.034, min: 0.022, color: "#1c1b19" },
        ...(line
          ? [{ text: line, font: "sans", size: 0.02, min: 0.014, tracking: 0.1, upper: true, weight: 500, color: "#403c36", gap: 0.012 } as const]
          : []),
      ],
      w,
      fonts,
      PLATE_PPM,
    );
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
    return { texture: t, height: h, width: w };
  }, [title, line, fonts, gl]);

  useEffect(() => {
    invalidate();
    return () => texture.dispose();
  }, [texture, invalidate]);

  return (
    <mesh position-z={0.002} raycast={noRaycast} renderOrder={3}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} />
    </mesh>
  );
}

const HALF_W = ROOM.width / 2;
export const WALL_T = 0.5;

/** For meshes a click should pass through (light pools, shadows, labels): only walls and pictures stop it. */
export const noRaycast = () => null;

/**
 * Soft radial falloff for the light pools on the walls. Built from raw pixels,
 * not a canvas: browsers that add anti-fingerprinting noise to canvas pixels
 * (Safari) turned a canvas gradient into coloured specks once lit additively.
 */
export function usePoolTexture() {
  return useMemo(() => {
    const size = 64;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5) / size - 0.5;
        const dy = (y + 0.5) / size - 0.46; // a touch brighter towards the lamp above
        const d = Math.min(1, Math.hypot(dx, dy) * 2);
        // bright core, 45% at mid radius, fading to nothing at the rim
        const falloff = d < 0.45 ? 1 - (0.55 * d) / 0.45 : 0.45 * (1 - (d - 0.45) / 0.55) ** 1.5;
        const i = (y * size + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 255;
        data[i + 3] = Math.round(falloff * 255);
      }
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }, []);
}

/**
 * The picture itself. It skips the scene's tone mapping, which crushes dark
 * paintings, so its colours reach the screen as they are in the file; the
 * room's light and the picture's own glow (a picture light) together bring it
 * to about the file's brightness.
 */
function PictureSurface({ url, width, height, glow }: { url: string; width: number; height: number; glow: number }) {
  const texture = useImageTexture(url);
  return (
    <mesh position-z={0.052}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial
        map={texture}
        emissiveMap={texture}
        emissive="#ffffff"
        emissiveIntensity={glow}
        roughness={0.72}
        metalness={0}
        toneMapped={false}
      />
    </mesh>
  );
}

function RoomPicture({ picture, look, pool }: { picture: RoomPictureData; look: Look; pool: THREE.Texture }) {
  const slot = SLOTS[picture.slot];
  const shadow = useShadowTexture();
  if (!slot) return null;
  const { width, height } = pictureSize(slot, picture.aspect, { width: picture.widthCm ?? null, height: picture.heightCm ?? null });
  const outer = look.frame === "gilt" ? trim.giltFrame : look.frame === "black" ? trim.blackFrame : frameMaterial;
  const border = look.frame === "black" ? 0.05 : 0.16;

  return (
    <group position={slot.position} rotation-y={slot.rotationY} userData={{ pictureId: picture.id }}>
      {/* light pool from an imagined picture light, then the frame's soft shadow */}
      <mesh position={[0, height * 0.12, 0.012]} renderOrder={1} raycast={noRaycast}>
        <planeGeometry args={[width * 1.9 + 0.8, height * 1.7 + 0.8]} />
        <meshBasicMaterial
          map={pool}
          color={look.pool.color}
          transparent
          opacity={look.pool.opacity}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
      <mesh position={[0, -0.1, 0.02]} renderOrder={2} raycast={noRaycast}>
        <planeGeometry args={[width * 1.45, height * 1.45]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={0.7} polygonOffset polygonOffsetFactor={-2} />
      </mesh>

      <group position-z={0.06}>
        <mesh material={outer}>
          <boxGeometry args={[width + border, height + border, 0.08]} />
        </mesh>
        {look.frame !== "black" && (
          <mesh material={frameGoldMaterial} position-z={0.005}>
            <boxGeometry args={[width + 0.05, height + 0.05, 0.08]} />
          </mesh>
        )}
        <Suspense fallback={<PicturePlaceholder width={width} height={height} z={0.052} />}>
          <PictureSurface url={picture.url} width={width} height={height} glow={look.pictureGlow} />
        </Suspense>
        {/* wall label */}
        <group position={[width / 2 + border / 2 + 0.33, -height / 2 + 0.2, 0]}>
          <mesh material={trim.label} raycast={noRaycast}>
            <planeGeometry args={[PLATE.width, PLATE.height]} />
          </mesh>
          {picture.label ? (
            <Suspense fallback={null}>
              <PlateText title={picture.label.title} line={picture.label.line} />
            </Suspense>
          ) : null}
        </group>
      </group>
    </group>
  );
}

/** Walnut panelling to dado height, with a bronze rail, along one wall. */
function Wainscot({ length, position, rotationY }: { length: number; position: [number, number, number]; rotationY: number }) {
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0.52, 0.03]} material={trim.walnut}>
        <boxGeometry args={[length, 1.04, 0.06]} />
      </mesh>
      <mesh position={[0, 1.06, 0.06]} material={trim.bronze}>
        <boxGeometry args={[length, 0.05, 0.05]} />
      </mesh>
      {/* picture rail near the ceiling */}
      <mesh position={[0, ROOM.height - 0.55, 0.03]} material={trim.bronze}>
        <boxGeometry args={[length, 0.035, 0.04]} />
      </mesh>
    </group>
  );
}

function Fixtures({ look }: { look: Look }) {
  const y = ROOM.height - 0.02;
  const zMid = -ROOM.depth / 2;
  if (look.fixture === "laylight") {
    return (
      <group>
        {/* frosted glass laylight in a bronze surround */}
        <mesh rotation-x={Math.PI / 2} position={[0, y, zMid]}>
          <planeGeometry args={[6, 15]} />
          <meshBasicMaterial color="#f3e3c2" toneMapped={false} />
        </mesh>
        {/* bronze surround: four bars round the glass */}
        {[-1, 1].map((s) => (
          <mesh key={`x${s}`} position={[s * 3.08, y - 0.05, zMid]} material={trim.bronze}>
            <boxGeometry args={[0.16, 0.1, 15.32]} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`z${s}`} position={[0, y - 0.05, zMid + s * 7.58]} material={trim.bronze}>
            <boxGeometry args={[6.32, 0.1, 0.16]} />
          </mesh>
        ))}
      </group>
    );
  }
  if (look.fixture === "strips") {
    return (
      <group>
        {[-3.2, 0, 3.2].map((x) => (
          <mesh key={x} rotation-x={Math.PI / 2} position={[x, y, zMid]}>
            <planeGeometry args={[0.18, ROOM.depth - 3]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
        ))}
      </group>
    );
  }
  if (look.fixture === "skylight") {
    return (
      <mesh rotation-x={Math.PI / 2} position={[0, y, zMid]}>
        <planeGeometry args={[2.6, ROOM.depth - 6]} />
        <meshBasicMaterial color="#f5e8ce" toneMapped={false} />
      </mesh>
    );
  }
  // spots: a small lamp above every slot
  return (
    <group>
      {SLOTS.map((slot) => {
        const [x, , z] = slot.position;
        const inward = 1.6;
        const px = slot.wall === "left" ? x + inward : slot.wall === "right" ? x - inward : x;
        const pz = slot.wall === "back" ? z + inward : slot.wall === "entrance" ? z - inward : z;
        return (
          <mesh key={slot.index} position={[px, y - 0.06, pz]}>
            <cylinderGeometry args={[0.07, 0.09, 0.12, 12]} />
            <meshBasicMaterial color="#fff1d6" toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * A style's light and air: background, fog, the baked environment, soft fills
 * and the exposure. No shadows, reflections or post effects: it has to stay
 * light enough for a fanless laptop to walk through at full frame rate.
 */
export function RoomLighting({ style, fills }: { style: RoomStyle; fills?: number[] }) {
  const look = LOOKS[style];
  const get = useThree((s) => s.get);

  // each style has its own exposure; set on the live renderer
  useEffect(() => {
    const { gl, invalidate } = get();
    gl.toneMappingExposure = look.exposure;
    invalidate();
  }, [get, look.exposure]);

  return (
    <>
      <color attach="background" args={[look.background]} />
      {look.fog && <fogExp2 attach="fog" args={[look.fog.color, look.fog.density]} />}

      <Environment frames={1} resolution={256} environmentIntensity={look.environment}>
        <color attach="background" args={["#0b0a0c"]} />
        <Lightformer intensity={4} rotation-x={Math.PI / 2} position={[0, 8, -11]} scale={[6, 16, 1]} color="#fff1d6" />
        <Lightformer intensity={0.7} rotation-y={Math.PI / 2} position={[-10, 3, -11]} scale={[24, 4, 1]} color="#4a4238" />
        <Lightformer intensity={0.7} rotation-y={-Math.PI / 2} position={[10, 3, -11]} scale={[24, 4, 1]} color="#3a3a46" />
        <Lightformer intensity={1} rotation-x={-Math.PI / 2} position={[0, -4, -11]} scale={[16, 26, 1]} color="#221d15" />
      </Environment>

      <ambientLight intensity={look.ambient.intensity} color={look.ambient.color} />
      <hemisphereLight intensity={look.hemisphere.intensity} color={look.hemisphere.sky} groundColor={look.hemisphere.ground} />
      {look.fills.map((f, i) => (
        <pointLight
          key={i}
          position={[0, ROOM.height - 1, fills?.[i] ?? f.z]}
          intensity={f.intensity}
          color={f.color}
          distance={20}
          decay={2}
        />
      ))}
    </>
  );
}

/** A single exhibition room in one of the four styles, with pictures hung in its wall slots. */
export default function RoomScene({ style, pictures }: { style: RoomStyle; pictures: RoomPictureData[] }) {
  const look = LOOKS[style];
  const surfaces = getSurfaces(style);
  const pool = usePoolTexture();

  const doorSide = (ROOM.width - ROOM.doorWidth) / 2;

  return (
    <>
      <RoomLighting style={style} />

      {/* floor and ceiling */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -ROOM.depth / 2]} material={surfaces.floor}>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, ROOM.height, -ROOM.depth / 2]} material={surfaces.ceiling}>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
      </mesh>
      <Fixtures look={look} />

      {/* side walls: inner faces at x = ±7 */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * (HALF_W + WALL_T / 2), ROOM.height / 2, -ROOM.depth / 2]}
          material={surfaces.sideWall}
        >
          <boxGeometry args={[WALL_T, ROOM.height, ROOM.depth + WALL_T * 2]} />
        </mesh>
      ))}
      {/* back wall */}
      <mesh position={[0, ROOM.height / 2, -ROOM.depth - WALL_T / 2]} material={surfaces.endWall}>
        <boxGeometry args={[ROOM.width, ROOM.height, WALL_T]} />
      </mesh>
      {/* entrance wall, either side of the door, and the lintel */}
      {[-1, 1].map((s) => (
        <mesh
          key={`e${s}`}
          position={[s * (ROOM.doorWidth / 2 + doorSide / 2), ROOM.height / 2, WALL_T / 2]}
          material={surfaces.endWall}
        >
          <boxGeometry args={[doorSide, ROOM.height, WALL_T]} />
        </mesh>
      ))}
      <mesh
        position={[0, ROOM.doorHeight + (ROOM.height - ROOM.doorHeight) / 2, WALL_T / 2]}
        material={surfaces.endWall}
      >
        <boxGeometry args={[ROOM.doorWidth, ROOM.height - ROOM.doorHeight, WALL_T]} />
      </mesh>

      {/* skirting with a shadow gap, all round */}
      {[-1, 1].map((s) => (
        <mesh key={`k${s}`} position={[s * (HALF_W - 0.02), 0.07, -ROOM.depth / 2]} material={trim.shadowGap}>
          <boxGeometry args={[0.04, 0.14, ROOM.depth]} />
        </mesh>
      ))}
      <mesh position={[0, 0.07, -ROOM.depth + 0.02]} material={trim.shadowGap}>
        <boxGeometry args={[ROOM.width, 0.14, 0.04]} />
      </mesh>

      {look.wainscot && (
        <group>
          <Wainscot length={ROOM.depth} position={[-HALF_W, 0, -ROOM.depth / 2]} rotationY={Math.PI / 2} />
          <Wainscot length={ROOM.depth} position={[HALF_W, 0, -ROOM.depth / 2]} rotationY={-Math.PI / 2} />
          <Wainscot length={ROOM.width} position={[0, 0, -ROOM.depth]} rotationY={0} />
          {[-1, 1].map((s) => (
            <Wainscot
              key={s}
              length={doorSide}
              position={[s * (ROOM.doorWidth / 2 + doorSide / 2), 0, 0]}
              rotationY={Math.PI}
            />
          ))}
        </group>
      )}

      {pictures.map((p) => (
        <RoomPicture key={p.id} picture={p} look={look} pool={pool} />
      ))}
    </>
  );
}
