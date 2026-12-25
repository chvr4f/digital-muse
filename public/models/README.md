# Your 3D models

Drop your own `.glb` or `.gltf` files in this folder, then point the manifest
at them in [`lib/customModels.ts`](../../lib/customModels.ts).

## Replace the lobby sculpture

```ts
// lib/customModels.ts
export const SCULPTURE_MODEL: CustomModel | null = {
  file: "my-statue.glb",
  fitAxis: "height", // fit the statue's height to the dais
};
```

## Replace paintings with models

Keyed by artwork id (0–9, see `lib/artworks.ts`):

```ts
export const PAINTING_MODELS: Record<number, CustomModel> = {
  3: { file: "relief.glb" },
  4: { file: "bust.glb", rotationY: Math.PI }, // spin 180° to face the room
};
```

Each model is auto-centered and auto-scaled to its spot. Fine-tune with the
optional fields: `scale` (multiplier), `offsetY` (nudge up/down), `rotationY`
(turn to face the right way), `fitAxis` (`"height" | "width" | "depth" | "max"`).

**Tips**
- Prefer `.glb` (single file, textures embedded). Compress it before adding it
  (see below) — the models here are 100–600 KB each.
- If your model looks black, it has no baked lighting — that's fine, the scene
  lights it; make sure it uses PBR/standard materials.
- Draco- and Meshopt-compressed models are supported automatically. The Draco
  decoder is served from `public/draco/` (copied from
  `node_modules/three/examples/jsm/libs/draco/gltf/`), not from a CDN.
- Each room's models and pictures load when the visitor reaches the room before
  it, so a new model only adds to the first load if it stands in the lobby.

## Compressing models

Draco geometry compression, textures resized to at most 1024 px and stored as
WebP. Run from the project root; needs only `npx` (nothing is added to the
project):

```sh
# one new model
npx -y @gltf-transform/cli@4 optimize public/models/my-statue.glb public/models/my-statue.glb \
  --compress draco --simplify false --texture-compress webp --texture-size 1024

# every model in the folder (this is how the current files were made)
for f in public/models/*.glb; do
  npx -y @gltf-transform/cli@4 optimize "$f" "${f%.glb}.tmp.glb" \
    --compress draco --simplify false --texture-compress webp --texture-size 1024 \
    && mv "${f%.glb}.tmp.glb" "$f"
done
```

Compress each model once: running it again on an already compressed file
re-quantizes the geometry and loses a little precision each time. Check the
result with `npx -y @gltf-transform/cli@4 inspect public/models/my-statue.glb`.
- `thumbs/` holds the small picture of each sculpture shown on the credits page
  (`portrait` in `lib/credits.ts`). If you replace a model, replace its picture.
