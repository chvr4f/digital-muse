// Lets Node run the app's TypeScript as it is: resolves "@/…" and imports without an
// extension the way the bundler does, and makes "server-only" a no-op.
import { registerHooks } from "node:module";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ENDINGS = ["", ".ts", ".tsx", "/index.ts"];

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    const from = context.parentURL?.startsWith("file:") ? dirname(fileURLToPath(context.parentURL)) : ROOT;
    const path = specifier.startsWith("@/")
      ? join(ROOT, specifier.slice(2))
      : /^\.\.?\//.test(specifier)
        ? resolve(from, specifier)
        : null;
    if (path && !path.includes("node_modules")) {
      const file = ENDINGS.map((end) => path + end).find((f) => existsSync(f) && statSync(f).isFile());
      if (file) return { ...next(pathToFileURL(file).href, context), format: "module-typescript" };
    }
    const found = next(specifier, context);
    // package.json has no "type": say outright that our TypeScript is ES modules
    return /\.ts$/.test(found.url) && !found.url.includes("node_modules") ? { ...found, format: "module-typescript" } : found;
  },
});
