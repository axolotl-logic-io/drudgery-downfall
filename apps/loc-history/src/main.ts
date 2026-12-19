// Writes the lines-of-code history report for a Git repository and prints
// the report's path.
//
// Usage: node src/main.ts [--repository PATH] [--ref REF] [--output FILE]
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { measureHistory } from "./history.ts";
import { renderReport } from "./report.ts";

const APP_ROOT = fileURLToPath(new URL("..", import.meta.url));
const DEFAULT_REPOSITORY = path.resolve(APP_ROOT, "../..");
const DEFAULT_OUTPUT = path.join(APP_ROOT, "out/loc-history.html");

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      repository: { type: "string", default: DEFAULT_REPOSITORY },
      ref: { type: "string", default: "HEAD" },
      output: { type: "string", default: DEFAULT_OUTPUT },
    },
  });
  const repository = path.resolve(values.repository);
  const output = path.resolve(values.output);
  const snapshots = await measureHistory(repository, values.ref);
  const html = renderReport({
    snapshots,
    repository: path.basename(repository),
    ref: values.ref,
  });
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, html);
  process.stdout.write(`${output}\n`);
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${String(error)}\n`);
  process.exitCode = 1;
}
