"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { type CustomModel, modelUrl } from "@/lib/customModels";

// Draco-compressed models decode with our own copy of the decoder (public/draco,
// from three/examples/jsm/libs/draco/gltf) instead of Google's CDN.
useGLTF.setDecoderPath("/draco/");

/**
 * Loads one of your uploaded `.glb` / `.gltf` files and drops it into the
 * scene, auto-centered and auto-scaled to `targetSize`. It measures the raw
 * model's bounding box, recenters it on the origin, then scales so the chosen
 * axis matches the target — so any model, whatever units it was exported in,
 * lands at the right size in the right place.
 */
export default function UploadedModel({
  model,
  targetSize,
  /** When true the model sits on the ground (its base at y=0); else centered. */
  ground = false,
  castShadow = true,
  receiveShadow = true,
}: {
  model: CustomModel;
  targetSize: number;
  ground?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const { scene } = useGLTF(modelUrl(model.file));

  const object = useMemo(() => {
    // clone so the same file can be reused in multiple slots without conflict
    const root = scene.clone(true);

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const basis =
      model.fitAxis === "height"
        ? size.y
        : model.fitAxis === "width"
          ? size.x
          : model.fitAxis === "depth"
            ? size.z
            : Math.max(size.x, size.y, size.z);
    const fitScale = basis > 1e-6 ? targetSize / basis : 1;
    const scale = fitScale * (model.scale ?? 1);

    // recenter the raw model on the origin (base on the floor if `ground`)
    root.position.x = -center.x;
    root.position.z = -center.z;
    root.position.y = ground ? -box.min.y : -center.y;

    const wrapper = new THREE.Group();
    wrapper.add(root);
    wrapper.scale.setScalar(scale);
    wrapper.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
      }
    });
    return wrapper;
  }, [scene, targetSize, ground, castShadow, receiveShadow, model.scale, model.fitAxis]);

  // Compile its shaders (in parallel, where the driver allows) and upload its
  // textures before it appears, so a statue arriving mid-walk doesn't stall a frame.
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const rootScene = useThree((s) => s.scene);
  const [ready, setReady] = useState<THREE.Object3D | null>(null);
  useEffect(() => {
    let current = true;
    gl.compileAsync(object, camera, rootScene).then(() => {
      if (!current) return;
      object.traverse((o) => {
        const material = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (!material) return;
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) gl.initTexture(value);
      });
      setReady(object);
    });
    return () => {
      current = false;
    };
  }, [gl, camera, rootScene, object]);

  return (
    <primitive
      object={object}
      visible={ready === object}
      position-y={model.offsetY ?? 0}
      rotation-y={model.rotationY ?? 0}
    />
  );
}
