"use client";

import { useSyncExternalStore } from "react";

let supported: boolean | undefined;

function probe() {
  try {
    if (!window.WebGLRenderingContext) return false;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    // browsers allow only a few contexts at a time: hand this one back
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/** Asked once per page load. */
const canDraw = () => (supported ??= probe());
const never = () => () => {};

/** Can this browser draw the 3D rooms? `null` in the server's HTML and while it hydrates. */
export function useWebgl(): boolean | null {
  return useSyncExternalStore<boolean | null>(never, canDraw, () => null);
}
