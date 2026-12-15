"use client";

// must run before any material compiles: skips lighting math for out-of-range lights
import "@/lib/lightCulling";
import { Suspense, useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { Environment, Lightformer, ContactShadows, useGLTF } from "@react-three/drei";
import { EffectComposer, Bloom, Noise, Vignette, N8AO, SMAA } from "@react-three/postprocessing";
import type { EffectComposer as EffectComposerImpl } from "postprocessing";
import Museum from "./Museum";
import Sculpture from "./Sculpture";
import Paintings from "./Paintings";
import CuratorRoom from "./CuratorRoom";
import { StoreGallery, MembershipRoom, FinalRoom } from "./FinalRooms";
import { LightShaft, DustParticles, Lights } from "./Atmosphere";
import CameraRig from "./CameraRig";
import { world } from "@/lib/world";
import { customModelFiles, modelUrl } from "@/lib/customModels";

// warm the cache for any uploaded models so they stream in during the intro
customModelFiles().forEach((file) => useGLTF.preload(modelUrl(file)));

export default function Scene() {
  // The composer only resizes its buffers when the canvas size changes; the
  // frame driver can also lower the pixel ratio, so follow that too.
  const composer = useRef<EffectComposerImpl>(null);
  const dpr = useThree((s) => s.viewport.dpr);
  const size = useThree((s) => s.size);
  useEffect(() => {
    composer.current?.setSize(size.width, size.height);
  }, [dpr, size]);

  return (
    <>
      <color attach="background" args={["#09090b"]} />
      <fogExp2 attach="fog" args={["#0a0908", 0.012]} />

      <CameraRig />
      <Lights />

      {/*
       * IBL: a baked environment built from museum-shaped light panels — a
       * warm skylight card overhead, dim cool side fills, a faint floor
       * bounce. Gives every PBR material soft "global illumination" and
       * physically plausible reflections without shipping an HDRI file.
       */}
      <Environment frames={1} resolution={256} environmentIntensity={0.55}>
        <color attach="background" args={["#0b0a0c"]} />
        <Lightformer
          intensity={5}
          rotation-x={Math.PI / 2}
          position={[0, 8, -6]}
          scale={[9, 12, 1]}
          color="#fff1d6"
        />
        <Lightformer intensity={0.7} rotation-y={Math.PI / 2} position={[-12, 3, 0]} scale={[40, 5, 1]} color="#4a4238" />
        <Lightformer intensity={0.7} rotation-y={-Math.PI / 2} position={[12, 3, 0]} scale={[40, 5, 1]} color="#3a3a46" />
        <Lightformer intensity={1.1} rotation-x={-Math.PI / 2} position={[0, -4, -8]} scale={[24, 50, 1]} color="#221d15" />
        <Lightformer intensity={0.5} position={[0, 4, -30]} scale={[18, 8, 1]} color="#2e2a22" />
      </Environment>

      <Suspense fallback={null}>
        <Museum />
        <Sculpture />
        <Paintings />
        <CuratorRoom />
        <StoreGallery />
        <MembershipRoom />
        <FinalRoom />

        {/* soft baked contact shadows grounding the lobby set pieces */}
        <ContactShadows
          position={[-5.5, 0.02, -13]}
          scale={14}
          far={4.5}
          blur={2.4}
          opacity={0.6}
          resolution={512}
          frames={1}
          color="#000000"
        />
        <ContactShadows
          position={[0, 0.02, -40]}
          scale={13}
          far={3}
          blur={2.6}
          opacity={0.5}
          resolution={256}
          frames={1}
          color="#000000"
        />

        {/* layered god rays falling through the oculus, leaning with the sunset */}
        <group position={[-5.5, 6, -13]} rotation-z={0.075}>
          <LightShaft position={[0, 0, 0]} topRadius={3.3} bottomRadius={5} height={12} intensity={0.16} color="#ffd9a4" />
          <LightShaft position={[0, 0, 0]} topRadius={1.7} bottomRadius={2.9} height={12} intensity={0.24} color="#ffe6bc" />
        </group>
        <LightShaft position={[0, 6, -60]} topRadius={1.2} bottomRadius={2.6} height={12} intensity={0.13} />
        <LightShaft
          position={[0, 6, -96]}
          topRadius={1.1}
          bottomRadius={2.4}
          height={12}
          intensity={0.12}
          color="#ffddaa"
        />

        <DustParticles count={world.isMobile ? 500 : 1100} />
      </Suspense>

      {world.isMobile ? (
        <EffectComposer ref={composer} multisampling={0}>
          <Bloom intensity={0.42} luminanceThreshold={0.78} luminanceSmoothing={0.3} mipmapBlur />
          <Noise premultiply opacity={0.05} />
          <Vignette eskil={false} offset={0.2} darkness={0.5} />
          <SMAA />
        </EffectComposer>
      ) : (
        // N8AO is incompatible with EffectComposer multisampling — keep it 0 and
        // let SMAA handle edge quality. (Depth of field was dropped: it cost
        // about a quarter of the frame for a barely visible background blur.)
        <EffectComposer ref={composer} multisampling={0}>
          <N8AO aoRadius={1.4} intensity={2.6} distanceFalloff={0.6} quality="medium" halfRes color="black" />
          <Bloom intensity={0.5} luminanceThreshold={0.78} luminanceSmoothing={0.3} mipmapBlur />
          <Noise premultiply opacity={0.04} />
          <Vignette eskil={false} offset={0.22} darkness={0.5} />
          <SMAA />
        </EffectComposer>
      )}
    </>
  );
}
