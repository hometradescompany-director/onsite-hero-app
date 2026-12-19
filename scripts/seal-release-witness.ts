import { readFile, writeFile } from "node:fs/promises";
import { Recorder } from "../src/witness/sdk";

const [source, destination] = process.argv.slice(2);
const bytes = await readFile(source);
const { identity } = JSON.parse(bytes.toString("utf8"));
const recorder = await Recorder.open(undefined, "Release Witness");
const at = new Date().toISOString();
const artifact = await recorder.capture({ kind: "document", mimeType: "application/json", bytes, capturedAt: at });
await recorder.recordObservation({ subject: identity, artifacts: [artifact], recordedAt: at });
const bundle = await recorder.exportBundle();
if (!bundle.verification.intact || bundle.verification.signaturesChecked !== 1) throw Error("Witness verification failed");
await writeFile(destination, JSON.stringify(bundle, null, 2) + "\n");
console.log(JSON.stringify({identity, artifact: bundle.artifacts[0].contentHash, head: bundle.headHash, signatures: bundle.verification.signaturesChecked}));
