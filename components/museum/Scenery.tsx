"use client";

import { Suspense, use, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ROOM_SHAPES, type RoomShape, type RoomStyle } from "@/lib/room";
import { RoomLighting, WALL_T, noRaycast, usePoolTexture } from "@/components/room/RoomScene";
import { LOOKS, getSurfaces, trim } from "@/components/room/looks";
import { frameGoldMaterial, useShadowTexture } from "@/components/scene/Paintings";
import { PictureSlot, useImageTexture } from "@/components/scene/SectionAssets";
import { drawLettering, loadFonts, type LetterLine } from "./lettering";

/** Lettering colours that read on each style's walls. */
export const INK: Record<RoomStyle, { label: string; name: string; note: string }> = {
  classic_wood: { label: "#c9a46a", name: "#f1e8d8", note: "#d8ccb8" },
  white_cube: { label: "#8a6a3c", name: "#1c1b19", note: "#4a4743" },
  stone_hall: { label: "#d2b07a", name: "#f3ede2", note: "#d9d0c2" },
  dark_gallery: { label: "#c9a46a", name: "#ece7dd", note: "#b9b3a8" },
};

/** Painted-on lettering: a flat plane facing +z, centred on `position`. */
function Lettering({ lines, width, position }: { lines: LetterLine[]; width: number; position: [number, number, number] }) {
  const fonts = use(loadFonts());
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  // the lines arrive as a fresh array on every render; draw again only when their content changes
  const spec = JSON.stringify({ lines, width });

  const { texture, height } = useMemo(() => {
    const { lines: l, width: w } = JSON.parse(spec) as { lines: LetterLine[]; width: number };
    const { canvas, height: h } = drawLettering(l, w, fonts);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return { texture: t, height: h };
  }, [spec, fonts, gl]);

  useEffect(() => {
    invalidate();
    return () => texture.dispose();
  }, [texture, invalidate]);

  return (
    <mesh position={position} raycast={noRaycast} renderOrder={3}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} />
    </mesh>
  );
}

/** A soft wash of light on a wall, like the pools round the pictures. */
function Wash({ style, width, height, position }: { style: RoomStyle; width: number; height: number; position: [number, number, number] }) {
  const look = LOOKS[style];
  const pool = usePoolTexture();
  return (
    <mesh position={position} raycast={noRaycast} renderOrder={1}>
      <planeGeometry args={[width, height]} />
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
  );
}

/** How far the halls in front of doors run back, whatever the room behind the door measures. */
const HALL_DEPTH = ROOM_SHAPES.hall.depth;

/**
 * The hall in front of a wall whose face is at z = `face`: floor, side walls and
 * ceiling, as wide and high as the room the wall belongs to.
 */
function Hall({ style, room, face }: { style: RoomStyle; room: RoomShape; face: number }) {
  const { width, height } = room;
  const surfaces = getSurfaces(style, { width, height, depth: HALL_DEPTH });
  const z = face + HALL_DEPTH / 2;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, z]} material={surfaces.floor}>
        <planeGeometry args={[width, HALL_DEPTH]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, height, z]} material={surfaces.ceiling}>
        <planeGeometry args={[width, HALL_DEPTH]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 + WALL_T / 2), height / 2, z]} material={surfaces.sideWall}>
          <boxGeometry args={[WALL_T, height, HALL_DEPTH]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Outside a room's door: the hall you stand in and the lettering above the
 * door (the room's entrance wall itself is part of RoomScene).
 */
export function Forecourt({
  style,
  room,
  lines,
  width,
}: {
  style: RoomStyle;
  room: RoomShape;
  lines: LetterLine[];
  width: number;
}) {
  const face = WALL_T; // the entrance wall's outer face
  const y = room.doorHeight + (room.height - room.doorHeight) / 2;
  return (
    <group>
      <Hall style={style} room={room} face={face} />
      <Wash style={style} width={width + 3} height={3.4} position={[0, y + 0.1, face + 0.01]} />
      <Suspense fallback={null}>
        <Lettering lines={lines} width={width} position={[0, y, face + 0.02]} />
      </Suspense>
    </group>
  );
}

function PortraitSurface({ url, size }: { url: string; size: number }) {
  const texture = useImageTexture(url);
  return (
    <mesh position-z={0.052}>
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial map={texture} emissiveMap={texture} emissive="#ffffff" emissiveIntensity={0.12} roughness={0.75} />
    </mesh>
  );
}

/** The artist's portrait, framed and hung like a picture. */
function Portrait({ url, size, position }: { url: string; size: number; position: [number, number, number] }) {
  const shadow = useShadowTexture();
  return (
    <group position={position}>
      <mesh position={[0, -0.08, 0.02]} raycast={noRaycast}>
        <planeGeometry args={[size * 1.45, size * 1.45]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={0.7} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <group position-z={0.06}>
        <mesh material={trim.blackFrame}>
          <boxGeometry args={[size + 0.12, size + 0.12, 0.08]} />
        </mesh>
        <mesh material={frameGoldMaterial} position-z={0.005}>
          <boxGeometry args={[size + 0.04, size + 0.04, 0.08]} />
        </mesh>
        <PictureSlot url={url} width={size} height={size} z={0.052}>
          <PortraitSurface url={url} size={size} />
        </PictureSlot>
      </group>
    </group>
  );
}

/**
 * The last wall of the visit: about the artist, with their portrait if they
 * have one. The wall's face is at z = 0; visitors stand in front of it.
 */
export function EndHall({
  style,
  lines,
  width,
  portrait,
}: {
  style: RoomStyle;
  lines: LetterLine[];
  width: number;
  portrait: string | null;
}) {
  const room = ROOM_SHAPES.hall;
  const surfaces = getSurfaces(style, room);
  const letteringY = portrait ? 4.35 : 3.1;
  return (
    <>
      {/* the room's fills, moved in front of this wall */}
      <RoomLighting style={style} room={room} fills={[4, 12]} />
      <Hall style={style} room={room} face={0} />
      <mesh position={[0, room.height / 2, -WALL_T / 2]} material={surfaces.endWall}>
        <boxGeometry args={[room.width, room.height, WALL_T]} />
      </mesh>
      <mesh position={[0, 0.07, 0.02]} material={trim.shadowGap}>
        <boxGeometry args={[room.width, 0.14, 0.04]} />
      </mesh>
      <Wash style={style} width={width + 3} height={portrait ? 6 : 3.6} position={[0, portrait ? 3.2 : letteringY, 0.01]} />
      <Suspense fallback={null}>
        <Lettering lines={lines} width={width} position={[0, letteringY, 0.02]} />
      </Suspense>
      {portrait ? <Portrait url={portrait} size={1.15} position={[0, 2.0, 0]} /> : null}
    </>
  );
}

/** Finds the picture under a point of the screen; the canvas hands the means over when it mounts. */
export class Picker {
  private find: ((clientX: number, clientY: number) => string | null) | null = null;

  attach(find: (clientX: number, clientY: number) => string | null) {
    this.find = find;
    return () => {
      if (this.find === find) this.find = null;
    };
  }

  pick(clientX: number, clientY: number) {
    return this.find?.(clientX, clientY) ?? null;
  }
}

/** Inside the canvas: casts a ray from the camera; walls stop it, so only pictures in sight are found. */
export function PickBridge({ picker }: { picker: Picker }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    raycaster.far = 40;
    const pointer = new THREE.Vector2();
    return picker.attach((clientX, clientY) => {
      const { camera, scene, gl } = get();
      const rect = gl.domElement.getBoundingClientRect();
      pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(scene.children, true)[0];
      for (let node: THREE.Object3D | null = hit?.object ?? null; node; node = node.parent) {
        const id = node.userData?.pictureId;
        if (typeof id === "string") return id;
      }
      return null;
    });
  }, [get, picker]);
  return null;
}
