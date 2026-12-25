"use client";

import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import * as THREE from "three";
import { useLoader, useThree } from "@react-three/fiber";
import Failsafe from "./Failsafe";
import { sectionIndex, type SectionId } from "@/lib/sections";
import {
  finishLoading,
  sectionInReach,
  subscribeVisitedSections,
  trackLoading,
  untrackLoading,
  visitedSections,
} from "@/lib/sectionAssets";

/**
 * Models and pictures that belong to one room. They mount — and so start
 * loading — once the visitor is in that section or the one before it, inside
 * their own Suspense boundary so nothing else waits for them. `fallback`
 * stands in until then.
 */
export function SectionAssets({
  section,
  fallback = null,
  children,
}: {
  section: SectionId;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const visited = useSyncExternalStore(subscribeVisitedSections, visitedSections, () => 0);
  const show = sectionInReach(visited, sectionIndex(section));
  const [token] = useState(() => ({}));

  useEffect(() => {
    if (!show) return;
    trackLoading(token);
    return () => untrackLoading(token);
  }, [show, token]);

  if (!show) return fallback;
  return (
    <Failsafe fallback={fallback} onFail={() => finishLoading(token)}>
      <Suspense fallback={fallback}>
        {children}
        <Loaded token={token} />
      </Suspense>
    </Failsafe>
  );
}

/** Commits together with its Suspense siblings, i.e. once all of them have loaded. */
function Loaded({ token }: { token: object }) {
  useEffect(() => finishLoading(token), [token]);
  return null;
}

/** Dark canvas tone of the old masters: a picture that hasn't loaded yet reads as a painting from afar, not an empty frame. */
const placeholderMaterial = new THREE.MeshStandardMaterial({ color: "#2a231b", roughness: 0.9 });

/** Stands in for a picture until its image arrives. */
export function PicturePlaceholder({ width, height, z = 0 }: { width: number; height: number; z?: number }) {
  return (
    <mesh position-z={z} material={placeholderMaterial}>
      <planeGeometry args={[width, height]} />
    </mesh>
  );
}

/** Pictures are hung at most this many pixels on a side (the viewer shows the full file). */
const MAX_PICTURE = 1024;

/**
 * createImageBitmap with options works in every current browser; three.js uses
 * the same test for its glTF textures (older Safari and Firefox mishandle it).
 */
const bitmapsWork = (() => {
  if (typeof createImageBitmap === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const safari = /^((?!chrome|android).)*safari/i.test(ua) ? Number(ua.match(/Version\/(\d+)/)?.[1] ?? 0) : Infinity;
  const firefox = ua.includes("Firefox") ? Number(ua.match(/Firefox\/(\d+)\./)?.[1] ?? 0) : Infinity;
  return safari >= 17 && firefox >= 98;
})();

/**
 * Loads a picture as a texture with the decoding and resizing done off the main
 * thread, so its GPU upload is a quick copy. Uploading plain <img> textures made
 * the browser flip and convert each one on the main thread: the wall's six
 * paintings arriving together stalled a frame for ~66 ms.
 */
class PictureLoader extends THREE.Loader<THREE.Texture> {
  load(
    url: string,
    onLoad?: (texture: THREE.Texture) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (err: unknown) => void,
  ) {
    if (!bitmapsWork) {
      // fallback: a normal <img> texture, at least decoded before it's handed over
      return new THREE.TextureLoader(this.manager).load(
        url,
        (texture) => {
          prepare(texture);
          (texture.image as HTMLImageElement)
            .decode()
            .catch(() => {})
            .then(() => onLoad?.(texture));
        },
        onProgress,
        onError,
      );
    }

    const texture = new THREE.Texture();
    this.manager.itemStart(url);
    fetch(this.manager.resolveURL(url))
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status} ${url}`);
        return res.blob();
      })
      .then((blob) => createImageBitmap(blob, { premultiplyAlpha: "none" }))
      .then((full) => {
        const scale = Math.min(1, MAX_PICTURE / Math.max(full.width, full.height));
        if (scale === 1) return full;
        return createImageBitmap(full, {
          resizeWidth: Math.round(full.width * scale),
          resizeHeight: Math.round(full.height * scale),
          resizeQuality: "high",
        }).finally(() => full.close());
      })
      .then((bitmap) => {
        texture.image = bitmap;
        // bitmaps upload as stored (top row first): flip with the UV transform instead
        texture.flipY = false;
        texture.repeat.y = -1;
        texture.offset.y = 1;
        prepare(texture);
        texture.needsUpdate = true;
        onLoad?.(texture);
      })
      .catch((err) => {
        onError?.(err);
        this.manager.itemError(url);
      })
      .finally(() => this.manager.itemEnd(url));
    return texture;
  }
}

function prepare(texture: THREE.Texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
}

/**
 * An uploaded image as a texture, decoded off the main thread and uploaded as
 * soon as it arrives. The wall, the curator's cards and the store's prints
 * share one texture per image: one download, one GPU upload.
 */
export function useImageTexture(url: string) {
  const texture = useLoader(PictureLoader, url);
  const gl = useThree((s) => s.gl);
  useEffect(() => gl.initTexture(texture), [gl, texture]);
  return texture;
}

/** A picture with a stand-in while it loads, and if it can't be loaded. */
export function PictureSlot({
  url,
  width,
  height,
  z = 0,
  children,
}: {
  url: string;
  width: number;
  height: number;
  z?: number;
  children: ReactNode;
}) {
  const standIn = <PicturePlaceholder width={width} height={height} z={z} />;
  return (
    <Failsafe key={url} fallback={standIn} onRetry={() => useLoader.clear(PictureLoader, url)}>
      <Suspense fallback={standIn}>{children}</Suspense>
    </Failsafe>
  );
}
