import { spawnSync } from "node:child_process";
import process from "node:process";
import { CommandError } from "@/cli/base/command-error.ts";
import { CommandInputError } from "@/cli/base/command-input-error.ts";
import { parseTyped, programParser, withHelp } from "@/cli/base/command-line.ts";
import { explainFailure } from "@/cli/base/explain-failure.ts";
import { printAnswer, printNote } from "@/cli/base/output.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { sectionText } from "@/cli/base/table.ts";
import { listMeasurements, type Measurement, measure, together } from "./measurements.ts";
import { compareResults, describeComparison, describeResults } from "./report.ts";
import { type Results, readResults, resultsPath, saveResults } from "./results.ts";

const PROGRAM = "measure-web-vitals";
const PROFILES = ["phone", "desktop"] as const;
const DEFAULT_RUNS = 5;
const RESULTS_NAME = /^[\w-]+$/u;
const LAST_RESULTS = "last";

interface Choices {
  readonly page: readonly string[] | undefined;
  readonly interaction: readonly string[] | undefined;
  readonly profile: string | undefined;
}

function git(...args: readonly string[]): string {
  return spawnSync("git", args, { cwd: ROOT, encoding: "utf8" }).stdout.trim();
}

/** Finds a name or a page's address, or else every name that holds the words. */
function matching(words: string, all: readonly Measurement[]): readonly Measurement[] {
  const wanted = words.toLowerCase();
  const exact = all.filter(
    ({ name, where }) => name.toLowerCase() === wanted || where.toLowerCase() === wanted,
  );
  const found =
    exact.length > 0 ? exact : all.filter(({ name }) => name.toLowerCase().includes(wanted));
  if (found.length === 0) {
    throw new CommandInputError(
      `Nothing to measure matches “${words}”. To see the names, run: ${PROGRAM} --list`,
    );
  }
  return found;
}

function chosenOf(
  all: readonly Measurement[],
  kind: Measurement["kind"],
  { page, interaction }: Choices,
): readonly Measurement[] {
  const names = { page, interaction }[kind];
  const ofKind = all.filter((measurement) => measurement.kind === kind);
  if (names === undefined && (page ?? interaction) !== undefined) {
    return [];
  }
  if (names === undefined || names.length === 0) {
    return ofKind.filter(({ isOnRequest }) => !isOnRequest);
  }
  return [...new Set(names.flatMap((words) => matching(words, ofKind)))];
}

function choose(all: readonly Measurement[], choices: Choices): readonly Measurement[] {
  const { profile } = choices;
  const ofProfile = all.filter((one) => profile === undefined || one.profile === profile);
  return [...chosenOf(ofProfile, "page", choices), ...chosenOf(ofProfile, "interaction", choices)];
}

function describeChoices(chosen: readonly Measurement[], isEverything: boolean): string {
  const [profile] = chosen.map((one) => one.profile);
  const rows = chosen.filter((one) => one.profile === profile);
  const pages = rows.filter(({ kind }) => kind === "page");
  const interactions = rows.filter(({ kind }) => kind === "interaction");
  const parts = [
    sectionText(
      "Pages",
      ["Name", "Address", isEverything ? "Measured" : ""],
      pages.map(({ name, where, isOnRequest }) => [
        name,
        where,
        isOnRequest && isEverything ? "only by name" : "",
      ]),
    ),
    sectionText(
      "Interactions",
      ["Name"],
      interactions.map(({ name }) => [name]),
    ),
  ];
  return parts.join("\n\n");
}

function checkName(name: string | undefined): void {
  if (name !== undefined && !RESULTS_NAME.test(name)) {
    throw new CommandInputError(
      "A name for results can have only letters, digits, hyphens and underscores.",
    );
  }
}

function noteFailures(measured: readonly Measurement[]): void {
  const failed = measured.filter(({ failures }) => failures > 0);
  if (failed.length > 0) {
    const names = new Set(failed.map(({ kind, name, profile }) => `${kind}: ${name}, ${profile}`));
    printNote(`\nThese failed at least once, as shown above:\n${[...names].join("\n")}`);
    process.exitCode = 1;
  }
}

/** Measures pages and interactions of a production build in this checkout. */
async function measureWebVitals(args: readonly string[]): Promise<void> {
  await explainFailure(PROGRAM, async () => {
    const parser = programParser(PROGRAM)
      // A repeated option adds to the ones before it.
      .parserConfiguration({ "populate--": true })
      .usage(
        "$0\n\nMeasure the web vitals of a production build. Without --page or --interaction, it measures everything",
      )
      .options({
        page: {
          type: "array",
          string: true,
          describe: "Measure these pages, by name or address. With no name, every page",
        },
        interaction: {
          type: "array",
          string: true,
          describe: "Measure these interactions, by name. With no name, every interaction",
        },
        profile: {
          choices: PROFILES,
          requiresArg: true,
          describe: "Measure on this device only",
        },
        runs: {
          type: "number",
          requiresArg: true,
          default: DEFAULT_RUNS,
          describe: "Measure each this many times",
        },
        save: {
          type: "string",
          requiresArg: true,
          default: LAST_RESULTS,
          describe: "Save the results under this name, over any earlier ones",
        },
        compare: {
          type: "string",
          requiresArg: true,
          describe: "Show what changed since the results with this name",
        },
        list: { type: "boolean", describe: "List what it would measure, and stop" },
        json: { type: "boolean", describe: "Print the answer as JSON, for scripts" },
      });
    const typed = await parseTyped(withHelp(parser), args);
    if (typed === undefined) {
      return;
    }
    const { page, interaction, profile, runs, save, compare, list, json } = typed;
    checkName(save);
    checkName(compare);
    if (!Number.isInteger(runs) || runs < 1) {
      throw new CommandInputError("--runs needs a whole number from 1.");
    }
    // Read first, because a wrong name should not cost a whole measurement.
    const before = compare === undefined ? undefined : await readResults(compare);
    const all = await listMeasurements();
    const isEverything = (page ?? interaction) === undefined;
    if (list === true) {
      const shown = isEverything ? all : choose(all, { page, interaction, profile });
      printAnswer(
        json === true ? JSON.stringify(shown, null, 2) : describeChoices(shown, isEverything),
      );
      return;
    }

    const commit = git("rev-parse", "HEAD");
    const isChanged = git("status", "--porcelain") !== "";
    const measured = await measure(choose(all, { page, interaction, profile }), runs);
    if (measured.every(({ runs: { length } }) => length === 0)) {
      throw new CommandError("Nothing was measured, as shown above, so no results were saved.");
    }
    if (measured.some(({ isMissed }) => isMissed)) {
      throw new CommandError("The run stopped early, so its results were not saved.");
    }
    const results: Results = {
      measuredAt: new Date().toISOString(),
      commit,
      isChanged,
      subjects: together(measured),
    };
    await saveResults(save, results);
    if (json === true) {
      const comparison = before === undefined ? undefined : compareResults(before, results);
      printAnswer(JSON.stringify({ ...results, comparison }, null, 2));
    } else {
      const parts = [describeResults(results)];
      if (compare !== undefined && before !== undefined) {
        parts.push(describeComparison(compare, before, results));
      }
      printAnswer(parts.join("\n\n"));
    }
    printNote(`\nSaved in ${resultsPath(save)}.`);
    noteFailures(measured);
  });
}

export { measureWebVitals };
