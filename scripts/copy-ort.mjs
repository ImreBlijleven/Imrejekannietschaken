// Kopieert de WebAssembly-runtime van onnxruntime-web naar public/ort, zodat de browser Maia-2 kan draaien.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "onnxruntime-web", "dist");
const dest = join(root, "public", "ort");

if (!existsSync(src)) {
  console.warn("[copy-ort] node_modules/onnxruntime-web niet gevonden, overgeslagen.");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const file of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) copyFileSync(join(src, file), join(dest, file));
console.log("[copy-ort] onnxruntime-web gekopieerd naar public/ort");
