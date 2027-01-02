import { mkdtempDisposable, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { CommandError } from "@/cli/base/command-error.ts";
import { updateProcessEnvironment } from "@/cli/shared/node-environment.mts";
import { packageProgram, runTool } from "@/cli/shared/run-tool.ts";
import type { Subject } from "./results.ts";

interface Measurement {
  readonly kind: Subject["kind"];
  readonly name: string;
  readonly profile: string;
  /** The page's address in src/app, or nothing for an interaction. */
  readonly where: string;
  readonly isOnRequest: boolean;
  /** One for each run that worked. */
  readonly runs: readonly Readonly<Record<string, number>>[];
  readonly failures: number;
  /** Whether the run ended before its turn. */
  readonly isMissed: boolean;
}

const TITLE = /^(?<kind>page|interaction): (?<name>.+)$/u;
const SPECIAL_CHARACTERS = /[\\^$.*+?()[\]{}|]/gu;

const SPEC = z.object({
  title: z.string(),
  tests: z.array(
    z.object({
      projectName: z.string(),
      annotations: z.array(z.object({ type: z.string(), description: z.string().optional() })),
      results: z.array(
        z.object({
          status: z.string().optional(),
          attachments: z.array(z.object({ name: z.string(), body: z.string().optional() })),
        }),
      ),
    }),
  ),
});
const SUITE = z.object({
  specs: z.array(SPEC),
  get suites() {
    return z.array(SUITE).optional();
  },
});
const REPORT = z.object({ suites: z.array(SUITE) });
const METRICS = z.record(z.string(), z.number());

type Suite = z.infer<typeof SUITE>;
type Spec = z.infer<typeof SPEC>;
type Outcome = Spec["tests"][number]["results"][number];

function specsOf({ specs, suites = [] }: Suite): readonly Spec[] {
  return [...specs, ...suites.flatMap(specsOf)];
}

function metricsOf({ status, attachments }: Outcome): readonly z.infer<typeof METRICS>[] {
  const body = attachments.find(({ name }) => name === "metrics")?.body;
  if (status !== "passed" || body === undefined) {
    return [];
  }
  return [METRICS.parse(JSON.parse(Buffer.from(body, "base64").toString("utf8")))];
}

function measurementsOf({ title, tests }: Spec): readonly Measurement[] {
  const { kind, name } = TITLE.exec(title)?.groups ?? {};
  if ((kind !== "page" && kind !== "interaction") || name === undefined) {
    throw new Error(`“${title}” names neither a page nor an interaction`);
  }
  return tests.map(({ projectName, annotations, results }) => {
    const runs = results.flatMap(metricsOf);
    return {
      kind,
      name,
      profile: projectName,
      where: annotations.find(({ type }) => type === "where")?.description ?? "",
      isOnRequest: annotations.some(({ type }) => type === "on request"),
      runs,
      failures: results.length - runs.length,
      isMissed: results.every(({ status }) => status === "skipped" || status === "interrupted"),
    };
  });
}

/** Runs Playwright's measurements, and reads its report. */
async function runPlaywright(
  args: readonly string[],
  output: "errors" | "shown",
): Promise<readonly Measurement[]> {
  await using folder = await mkdtempDisposable(join(tmpdir(), "web-vitals-"));
  const report = join(folder.path, "report.json");
  updateProcessEnvironment({ PLAYWRIGHT_JSON_OUTPUT_FILE: report });
  const reporter = output === "shown" ? "list,json" : "json";
  const result = runTool(
    packageProgram("playwright"),
    [
      "test",
      "--config",
      "measure/web-vitals/playwright.config.ts",
      "--reporter",
      reporter,
      ...args,
    ],
    { output, timeout: 0 },
  );
  const text = await readFile(report, "utf8").catch(() => undefined);
  if (text === undefined) {
    throw new CommandError(`Playwright ${result} without a report.`);
  }
  return REPORT.parse(JSON.parse(text)).suites.flatMap(specsOf).flatMap(measurementsOf);
}

/** Lists what can be measured, without building the site. */
async function listMeasurements(): Promise<readonly Measurement[]> {
  return await runPlaywright(["--list"], "errors");
}

async function measure(
  chosen: readonly Measurement[],
  runs: number,
): Promise<readonly Measurement[]> {
  const titles = new Set(chosen.map(({ kind, name }) => `${kind}: ${name}`));
  const words = [...titles].map((title) => title.replaceAll(SPECIAL_CHARACTERS, String.raw`\$&`));
  const profiles = new Set(chosen.map(({ profile }) => profile));
  return await runPlaywright(
    [
      `--grep=(${words.join("|")})$`,
      `--repeat-each=${runs}`,
      ...[...profiles].map((profile) => `--project=${profile}`),
    ],
    "shown",
  );
}

function together(measurements: readonly Measurement[]): Subject[] {
  const groups = Map.groupBy(
    measurements.filter(({ runs }) => runs.length > 0),
    ({ kind, name, profile }) => `${kind} ${name} ${profile}`,
  );
  return [...groups.values()].flatMap((group) => {
    const [first] = group;
    if (first === undefined) {
      return [];
    }
    const { kind, name, profile } = first;
    const metrics: Record<string, number[]> = {};
    for (const run of group.flatMap(({ runs }) => runs)) {
      for (const [metric, value] of Object.entries(run)) {
        metrics[metric] = [...(metrics[metric] ?? []), value];
      }
    }
    return [{ kind, name, profile, metrics }];
  });
}

export type { Measurement };
export { listMeasurements, measure, together };
