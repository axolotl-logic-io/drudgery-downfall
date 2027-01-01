import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { CommandError } from "@/cli/base/command-error.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { hasCode } from "@/shared/has-code.ts";

const FOLDER = "web-vitals-runs";

const SUBJECT = z.object({
  kind: z.enum(["page", "interaction"]),
  name: z.string(),
  profile: z.string(),
  /** Each metric's value in every run. */
  metrics: z.record(z.string(), z.array(z.number())),
});

const RESULTS = z.object({
  measuredAt: z.string(),
  commit: z.string(),
  /** Whether the checkout had changes that no commit holds. */
  isChanged: z.boolean(),
  subjects: z.array(SUBJECT),
});

type Subject = z.infer<typeof SUBJECT>;
type Results = z.infer<typeof RESULTS>;

function resultsPath(name: string): string {
  return `${FOLDER}/${name}.json`;
}

async function saveResults(name: string, results: Results): Promise<void> {
  await mkdir(join(ROOT, FOLDER), { recursive: true });
  await writeFile(join(ROOT, resultsPath(name)), `${JSON.stringify(results, null, 2)}\n`);
}

async function readResults(name: string): Promise<Results> {
  const path = resultsPath(name);
  try {
    return RESULTS.parse(JSON.parse(await readFile(join(ROOT, path), "utf8")));
  } catch (error) {
    if (hasCode(error, "ENOENT")) {
      throw new CommandError(`There is no ${path}. To make it, measure with --save ${name}.`);
    }
    throw error;
  }
}

export type { Results, Subject };
export { readResults, resultsPath, saveResults };
