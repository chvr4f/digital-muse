import * as THREE from "three";

/**
 * Skip the lighting math for lights that cannot reach the pixel.
 *
 * three.js runs the full BRDF for every point and spot light on every pixel,
 * even when the light's `distance` cutoff or spot cone has already zeroed its
 * contribution (`directLight.visible === false`). The museum has two dozen
 * such lights, each lighting only its own room, so nearly all of that work was
 * multiplied by zero, and it made every frame about 2.5× slower. Branching on
 * `visible` produces identical pixels at a fraction of the cost.
 *
 * Imported for its side effect; must run before any material compiles.
 */
const CALL =
  "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
const GUARDED = `if ( directLight.visible ) { ${CALL} }`;

const chunk = THREE.ShaderChunk.lights_fragment_begin;
if (chunk.includes(GUARDED)) {
  // already patched (hot reload)
} else if (chunk.includes(CALL)) {
  THREE.ShaderChunk.lights_fragment_begin = chunk.split(CALL).join(GUARDED);
} else if (process.env.NODE_ENV !== "production") {
  console.warn("[muse] three.js lighting shader changed; light culling patch not applied (scene will be slower).");
}
