"use client";

import { Canvas } from "@react-three/fiber";
import Scene from "./scene/Scene";
import FrameDriver from "./scene/FrameDriver";

/** The fixed 3D layer behind the editorial overlay. Loaded lazily, client-only. */
export default function CanvasScene() {
  return (
    // pan-y: the browser keeps vertical swipes (scrolling), sideways ones reach the look-around
    // aria-hidden: the words and the list of works are in the page itself
    <div aria-hidden className="fixed inset-0 z-0 touch-pan-y touch-pinch-zoom">
      <Canvas
        // FrameDriver decides when to render (frame cap, idle throttle, pause)
        frameloop="never"
        shadows="variance"
        camera={{ fov: 55, near: 0.1, far: 170, position: [0, 6.5, 15.5] }}
        // 1.5 looks nearly identical to 2 on Retina screens at ~44% fewer pixels;
        // FrameDriver lowers it further if the GPU can't keep up
        dpr={[1, 1.5]}
        gl={{
          antialias: false, // MSAA is done on the EffectComposer instead
          powerPreference: "high-performance",
          stencil: false,
        }}
        onCreated={({ gl }) => {
          // filmic exposure lift — ACES tone mapping is the R3F default
          gl.toneMappingExposure = 1.12;
        }}
      >
        <FrameDriver />
        <Scene />
      </Canvas>
    </div>
  );
}
