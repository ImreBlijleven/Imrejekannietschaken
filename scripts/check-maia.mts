// Controleert de Maia-2-koppeling tegen referenties uit de officiële Python-implementatie (github.com/CSSLab/maia2):
// 1. de bordcodering (board_to_tensor + spiegeling) en de legale zetten zijn exact gelijk;
// 2. het fp16-model in onnxruntime-web kiest dezelfde beste zet als het fp32-model in Python (op niveau 1500–1599).
// Gebruik: npm run check-maia
import { readFileSync } from "node:fs";
import * as ort from "onnxruntime-web";
import { encodeBoard, legalMoveIndices, maiaEloBucket, moveProbabilities } from "../src/lib/chess/maia-encode";

type Ref = { fen: string; ones: number[]; legal: number[]; best1550?: string };
const refs: Ref[] = JSON.parse(readFileSync("scripts/fixtures/maia2-ref.json", "utf8"));
const moves: string[] = JSON.parse(readFileSync("public/maia/moves.json", "utf8"));
const index = new Map(moves.map((m, i) => [m, i]));
ort.env.wasm.numThreads = 1;
const session = await ort.InferenceSession.create(readFileSync("public/maia/maia2-rapid-fp16.onnx"));
let problems = 0;
const fail = (msg: string) => {
  problems++;
  console.log(msg);
};
for (const r of refs) {
  const ones = Array.from(encodeBoard(r.fen).tensor).flatMap((v, i) => (v ? [i] : []));
  if (JSON.stringify(ones) !== JSON.stringify(r.ones)) fail(`✗ codering: ${r.fen}`);
  const legal = legalMoveIndices(r.fen, index);
  if (JSON.stringify(legal.map((m) => m.index).sort((a, b) => a - b)) !== JSON.stringify(r.legal))
    fail(`✗ legale zetten: ${r.fen}`);
  if (!r.best1550) continue;
  const e = new ort.Tensor("int64", BigInt64Array.from([BigInt(maiaEloBucket(1550))]), [1]);
  const out = await session.run({
    boards: new ort.Tensor("float32", encodeBoard(r.fen).tensor, [1, 18, 8, 8]),
    elo_self: e,
    elo_oppo: e,
  });
  const best = moveProbabilities(out.logits.data as Float32Array, legal)[0].uci;
  if (best !== r.best1550) fail(`✗ beste zet ${best}, verwacht ${r.best1550}: ${r.fen}`);
}
console.log(
  problems
    ? `\n${problems} probleem/problemen`
    : `✓ ${refs.length} stellingen gelijk aan Maia-2 (Python)\n\nAlles in orde`,
);
process.exit(problems ? 1 : 0);
