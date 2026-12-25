import { zip } from "./zip";

/**
 * A picture as a small 3D object at its true size, for a phone's own AR viewer to hang on a
 * real wall: a stretched canvas, the picture on its face. Two formats, because the phones
 * don't share one: GLB for Android (Scene Viewer) and USDZ for iPhones (Quick Look). Both are
 * short enough to write by hand, which spares visitors a 3D library.
 */

/** How deep the canvas stands off the wall, in metres. */
const DEPTH = 0.025;
/** Its sides and back: primed cotton (sRGB). */
const EDGE = [0.91, 0.89, 0.85] as const;
/** Smaller than a postcard or wider than a wall, a size is a slip of the keyboard. */
const LEAST = 0.03;
const MOST = 12;

export type ArSize = { width: number; height: number };

/** The picture's true size in metres, keeping the image's own shape; null when no size was given, or an impossible one. */
export function arSize(aspect: number, widthCm: number | null, heightCm: number | null): ArSize | null {
  if (!(aspect > 0) || !Number.isFinite(aspect)) return null;
  const w = widthCm ? widthCm / 100 : null;
  const h = heightCm ? heightCm / 100 : null;
  if (!w && !h) return null;
  // both given but not quite the image's shape (a cropped photo, a mount): the largest that fits inside
  const width = Math.min(w ?? Infinity, h ? h * aspect : Infinity);
  const size = { width, height: width / aspect };
  return Math.min(size.width, size.height) < LEAST || Math.max(size.width, size.height) > MOST ? null : size;
}

type Face = { normal: [number, number, number]; corners: [number, number, number][] };

/** The canvas standing on y = 0, its back against z = 0: the face first, then the four sides and the back. Corners run anticlockwise. */
function faces({ width, height }: ArSize): Face[] {
  const x = width / 2;
  const [y, z] = [height, DEPTH];
  return [
    { normal: [0, 0, 1], corners: [[-x, 0, z], [x, 0, z], [x, y, z], [-x, y, z]] },
    { normal: [1, 0, 0], corners: [[x, 0, z], [x, 0, 0], [x, y, 0], [x, y, z]] },
    { normal: [-1, 0, 0], corners: [[-x, 0, 0], [-x, 0, z], [-x, y, z], [-x, y, 0]] },
    { normal: [0, 1, 0], corners: [[-x, y, z], [x, y, z], [x, y, 0], [-x, y, 0]] },
    { normal: [0, -1, 0], corners: [[-x, 0, 0], [x, 0, 0], [x, 0, z], [-x, 0, z]] },
    { normal: [0, 0, -1], corners: [[x, 0, 0], [-x, 0, 0], [-x, y, 0], [x, y, 0]] },
  ];
}

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** The canvas as a binary glTF, for Android. `jpeg` is the picture. */
export function toGlb(size: ArSize, jpeg: Uint8Array): Uint8Array<ArrayBuffer> {
  const all = faces(size);
  const positions = new Float32Array(all.flatMap((f) => f.corners.flat()));
  const normals = new Float32Array(all.flatMap((f) => f.corners.flatMap(() => f.normal)));
  // glTF counts a picture from its top left
  const uvs = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
  const indices = new Uint16Array(all.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((n) => i * 4 + n)));

  const parts = [positions, normals, uvs, indices, jpeg].map((a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  const views: { buffer: 0; byteOffset: number; byteLength: number }[] = [];
  let length = 0;
  for (const part of parts) {
    views.push({ buffer: 0, byteOffset: length, byteLength: part.length });
    length += Math.ceil(part.length / 4) * 4;
  }
  const x = size.width / 2;
  const json = {
    asset: { version: "2.0", generator: "Muse" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "Canvas" }],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 },
          { attributes: { POSITION: 4, NORMAL: 5 }, indices: 6, material: 1 },
        ],
      },
    ],
    materials: [
      { name: "Picture", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.85 } },
      { name: "Edge", pbrMetallicRoughness: { baseColorFactor: [...EDGE.map(linear), 1], metallicFactor: 0, roughnessFactor: 1 } },
    ],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images: [{ bufferView: 4, mimeType: "image/jpeg" }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: "VEC3", min: [-x, 0, DEPTH], max: [x, size.height, DEPTH].map(Math.fround) },
      { bufferView: 1, componentType: 5126, count: 4, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count: 4, type: "VEC2" },
      { bufferView: 3, componentType: 5123, count: 6, type: "SCALAR" },
      { bufferView: 0, byteOffset: 48, componentType: 5126, count: 20, type: "VEC3", min: [-x, 0, 0], max: [x, size.height, DEPTH] },
      { bufferView: 1, byteOffset: 48, componentType: 5126, count: 20, type: "VEC3" },
      { bufferView: 3, byteOffset: 12, componentType: 5123, count: 30, type: "SCALAR" },
    ],
    bufferViews: views,
    buffers: [{ byteLength: length }],
  };
  // the bounds must be exactly what the stored 32-bit numbers say
  for (const a of json.accessors) {
    if (a.min) a.min = a.min.map(Math.fround);
    if (a.max) a.max = a.max.map(Math.fround);
  }
  // the second part's corners start at 4, not at 0
  for (let i = 6; i < indices.length; i++) indices[i] -= 4;

  const text = new TextEncoder().encode(JSON.stringify(json));
  const textLength = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + textLength + 8 + length);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, out.length, true);
  view.setUint32(12, textLength, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.fill(0x20, 20 + text.length, 20 + textLength);
  out.set(text, 20);
  const start = 20 + textLength;
  view.setUint32(start, length, true);
  view.setUint32(start + 4, 0x004e4942, true); // "BIN"
  parts.forEach((part, i) => out.set(part, start + 8 + views[i].byteOffset));
  return out;
}

const num = (n: number) => Number(n.toFixed(5));
const triple = (v: readonly number[]) => `(${v.map(num).join(", ")})`;

function mesh(name: string, material: string, all: Face[], uvs: boolean) {
  const corners = all.flatMap((f) => f.corners);
  const xs = [0, 1, 2].map((i) => corners.map((c) => c[i]));
  return `    def Mesh "${name}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        float3[] extent = [${triple(xs.map((v) => Math.min(...v)))}, ${triple(xs.map((v) => Math.max(...v)))}]
        int[] faceVertexCounts = [${all.map(() => 4).join(", ")}]
        int[] faceVertexIndices = [${corners.map((_, i) => i).join(", ")}]
        rel material:binding = </Canvas/Materials/${material}>
        normal3f[] normals = [${all.flatMap((f) => f.corners.map(() => triple(f.normal))).join(", ")}] (
            interpolation = "vertex"
        )
        point3f[] points = [${corners.map(triple).join(", ")}]${
          uvs
            ? `
        texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1)] (
            interpolation = "vertex"
        )`
            : ""
        }
        uniform token subdivisionScheme = "none"
    }`;
}

/** The scene inside the USDZ, as USD's text format. */
function toUsda(size: ArSize) {
  const [front, ...rest] = faces(size);
  return `#usda 1.0
(
    defaultPrim = "Canvas"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "Canvas" (
    assetInfo = {
        string name = "Canvas"
    }
    kind = "component"
)
{
${mesh("Picture", "Picture", [front], true)}

${mesh("Edges", "Edge", rest, false)}

    def Scope "Materials"
    {
        def Material "Picture"
        {
            token outputs:surface.connect = </Canvas/Materials/Picture/Surface.outputs:surface>

            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor.connect = </Canvas/Materials/Picture/Image.outputs:rgb>
                float inputs:metallic = 0
                float inputs:roughness = 0.85
                token outputs:surface
            }

            def Shader "Image"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @textures/picture.jpg@
                token inputs:sourceColorSpace = "sRGB"
                float2 inputs:st.connect = </Canvas/Materials/Picture/Corners.outputs:result>
                token inputs:wrapS = "clamp"
                token inputs:wrapT = "clamp"
                float3 outputs:rgb
            }

            def Shader "Corners"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 outputs:result
            }
        }

        def Material "Edge"
        {
            token outputs:surface.connect = </Canvas/Materials/Edge/Surface.outputs:surface>

            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor = ${triple(EDGE.map(linear))}
                float inputs:metallic = 0
                float inputs:roughness = 1
                token outputs:surface
            }
        }
    }
}
`;
}

/** The canvas as USDZ, for iPhones and iPads: a ZIP with the scene first and every file on a 64-byte boundary. */
export function toUsdz(size: ArSize, jpeg: Uint8Array): Uint8Array<ArrayBuffer> {
  return zip(
    [
      { name: "canvas.usda", data: new TextEncoder().encode(toUsda(size)) },
      { name: "textures/picture.jpg", data: jpeg },
    ],
    64,
  );
}

// ———————————————— handing it to the phone ————————————————

/** How this device can show it: iPhones and iPads, Android, a computer (scan the code instead), or not at all. */
export type ArMode = "ios" | "android" | "computer" | "none";

export function arMode(nav: { userAgent: string; platform?: string; maxTouchPoints?: number }, linksOpenAr: boolean): ArMode {
  const ua = nav.userAgent;
  // iPads say they're Macs; only their touch screen gives them away
  const ios = /iPad|iPhone|iPod/.test(ua) || (nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1);
  if (ios) return linksOpenAr ? "ios" : "none";
  if (/android/i.test(ua)) return /firefox|OculusBrowser/i.test(ua) ? "none" : "android";
  return "computer";
}

/** Android's address for "open this model in AR"; without AR on the phone it comes back to `fallback`. */
export function sceneViewerLink({ model, title, page, fallback }: { model: string; title: string; page: string; fallback: string }) {
  const query = new URLSearchParams({
    file: model,
    mode: "ar_preferred",
    resizable: "false",
    enable_vertical_placement: "true",
    title,
    link: page,
  });
  return `intent://arvr.google.com/scene-viewer/1.2?${query}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(
    fallback,
  )};end;`;
}

/** iPhones': the file, never scaled (it's the true size), and the page to share rather than the file. */
export const quickLookLink = (model: string, page: string) =>
  `${model}#allowsContentScaling=0&canonicalWebPageURL=${encodeURIComponent(page)}`;
