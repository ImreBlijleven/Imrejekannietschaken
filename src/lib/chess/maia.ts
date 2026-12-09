"use client";

// Maia-2 (MIT, github.com/CSSLab/maia2): een netwerk dat zetten voorspelt zoals mensen van een bepaalde rating ze
// spelen, getraind op Lichess-partijen. Draait in de browser met onnxruntime-web (WebAssembly, 1 thread).
// Het model (fp16, ±42 MB) en de runtime (±15 MB) worden één keer gedownload en daarna bewaard in de
// Cache Storage van de browser, zodat ze bij volgende partijen meteen klaar zijn.

import type { InferenceSession } from "onnxruntime-web";
import { encodeBoard, legalMoveIndices, maiaEloBucket, moveProbabilities, pickHumanMove } from "./maia-encode";

const MODEL_URL = "/maia/maia2-rapid-fp16.onnx";
const MOVES_URL = "/maia/moves.json";
const WASM_URL = "/ort/ort-wasm-simd-threaded.wasm";
const CACHE = "maia2-v1";

export type MaiaProgress = { loaded: number; total: number };

let ready: Promise<{ session: InferenceSession; index: Map<string, number> }> | null = null;

/** Bestand ophalen uit de cache, of downloaden (met voortgang) en daarna bewaren. */
async function cachedBytes(url: string, onBytes: (n: number, total: number) => void): Promise<Uint8Array> {
  let cache: Cache | null = null;
  try {
    cache = await caches.open(CACHE);
    const hit = await cache.match(url);
    if (hit) {
      const buf = new Uint8Array(await hit.arrayBuffer());
      onBytes(buf.byteLength, buf.byteLength);
      return buf;
    }
  } catch {
    cache = null; // geen Cache Storage (bv. privévenster): gewoon downloaden
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download mislukt (${res.status})`);
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.byteLength;
    onBytes(loaded, total || loaded);
  }
  const buf = new Uint8Array(loaded);
  let at = 0;
  for (const p of parts) {
    buf.set(p, at);
    at += p.byteLength;
  }
  try {
    await cache?.put(url, new Response(buf.slice(), { headers: { "content-type": "application/octet-stream" } }));
  } catch {
    /* opslag vol of geweigerd: volgende keer opnieuw downloaden */
  }
  return buf;
}

/** Zijn model en runtime al op dit toestel bewaard? */
export async function maiaDownloaded(): Promise<boolean> {
  try {
    const cache = await caches.open(CACHE);
    return !!(await cache.match(MODEL_URL)) && !!(await cache.match(WASM_URL));
  } catch {
    return false;
  }
}

/** Laad Maia (de eerste keer met download). `onProgress` krijgt bytes van model en runtime samen. */
export function loadMaia(
  onProgress?: (p: MaiaProgress) => void,
): Promise<{ session: InferenceSession; index: Map<string, number> }> {
  if (!ready) {
    ready = (async () => {
      const got = { model: [0, 42_532_602], wasm: [0, 14_848_852] };
      const report = () => onProgress?.({ loaded: got.model[0] + got.wasm[0], total: got.model[1] + got.wasm[1] });
      const [model, wasm, moves] = await Promise.all([
        cachedBytes(MODEL_URL, (n, t) => ((got.model = [n, t]), report())),
        cachedBytes(WASM_URL, (n, t) => ((got.wasm = [n, t]), report())),
        fetch(MOVES_URL).then((r) => r.json() as Promise<string[]>),
      ]);
      const ort = await import("onnxruntime-web/wasm");
      ort.env.wasm.numThreads = 1; // geen cross-origin isolation nodig
      ort.env.wasm.wasmPaths = {
        mjs: "/ort/ort-wasm-simd-threaded.mjs",
        wasm: URL.createObjectURL(new Blob([wasm.slice()], { type: "application/wasm" })),
      };
      const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
      return { session, index: new Map(moves.map((m, i) => [m, i])) };
    })();
    ready.catch(() => (ready = null));
  }
  return ready;
}

/**
 * Een menselijke zet op `elo`: Maia geeft per legale zet de kans dat een mens van dat niveau hem speelt; we kiezen
 * er willekeurig één naar die kans (alleen zetten met ≥5% kans). `uncertainty` (0..1) gebruiken we voor de bedenktijd.
 */
export async function maiaMove(fen: string, elo: number) {
  const { session, index } = await loadMaia();
  const ort = await import("onnxruntime-web/wasm");
  const { tensor } = encodeBoard(fen);
  const bucket = new ort.Tensor("int64", BigInt64Array.from([BigInt(maiaEloBucket(elo))]), [1]);
  // Het niveau van de tegenstander kennen we niet; we nemen hetzelfde niveau.
  const out = await session.run({
    boards: new ort.Tensor("float32", tensor, [1, 18, 8, 8]),
    elo_self: bucket,
    elo_oppo: bucket,
  });
  const probs = moveProbabilities(out.logits.data as Float32Array, legalMoveIndices(fen, index));
  if (!probs.length) return null;
  return pickHumanMove(probs);
}
