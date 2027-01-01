import { type Cell, sectionText } from "@/cli/base/table.ts";
import { isClearChange, median } from "./clear-change.ts";
import type { Results, Subject } from "./results.ts";

interface Metric {
  readonly label: string;
  /** The smallest change worth telling. */
  readonly least: number;
  readonly digits?: number;
  readonly hasRange?: boolean;
}

interface Change {
  readonly subject: string;
  readonly profile: string;
  readonly metric: string;
  readonly before: number;
  readonly after: number;
}

interface Comparison {
  readonly better: readonly Change[];
  readonly worse: readonly Change[];
  readonly unclear: number;
  /** What only one of the two results holds. */
  readonly unmatched: readonly string[];
}

// Fewer runs can't show a clear change.
const COMPARABLE_RUNS = 5;
const PERCENT = 100;
const FRAME_MS = 16;
const SHIFT_DIGITS = 4;

// Less is better for every one of them.
const METRICS: Readonly<Record<Subject["kind"], Readonly<Record<string, Metric>>>> = {
  page: {
    ttfb: { label: "TTFB", least: FRAME_MS },
    fcp: { label: "FCP", least: FRAME_MS },
    lcp: { label: "LCP", least: FRAME_MS, hasRange: true },
    cls: { label: "CLS", least: 0.001, digits: SHIFT_DIGITS },
    blocking: { label: "Blocking", least: FRAME_MS, hasRange: true },
    scriptKb: { label: "JS KB", least: 1 },
    htmlKb: { label: "HTML KB", least: 1 },
    elements: { label: "Elements", least: 1 },
    rebuilt: { label: "Rebuilt", least: 1 },
  },
  interaction: {
    inp: { label: "INP", least: FRAME_MS, hasRange: true },
    delay: { label: "Input delay", least: FRAME_MS },
    done: { label: "Done", least: FRAME_MS, hasRange: true },
    blocking: { label: "Blocking", least: FRAME_MS },
    cls: { label: "CLS", least: 0.001, digits: SHIFT_DIGITS },
  },
};

const TITLES = { page: "Pages", interaction: "Interactions" } as const;

function rounded(value: number, digits = 0): number {
  return Number(value.toFixed(digits));
}

function metricCell({ digits, hasRange }: Metric, values: readonly number[] = []): Cell {
  if (values.length === 0) {
    return "";
  }
  const middle = rounded(median(values), digits);
  if (hasRange !== true || values.length === 1) {
    return middle;
  }
  return `${middle} (${rounded(Math.min(...values))}–${rounded(Math.max(...values))})`;
}

function describeResults({ subjects }: Results): string {
  const profiles = new Set(subjects.map(({ profile }) => profile));
  const sections = [...profiles].flatMap((profile) =>
    (["page", "interaction"] as const).map((kind) => {
      const metrics = Object.entries(METRICS[kind]);
      const rows = subjects
        .filter((subject) => subject.kind === kind && subject.profile === profile)
        .map((subject) => [
          subject.name,
          ...metrics.map(([key, metric]) => metricCell(metric, subject.metrics[key])),
        ]);
      return rows.length === 0
        ? []
        : sectionText(
            `${TITLES[kind]}, ${profile}`,
            ["Name", ...metrics.map(([, { label }]) => label)],
            rows,
          );
    }),
  );
  return sections.flat().join("\n\n");
}

function subjectKey({ kind, name, profile }: Subject): string {
  return `${kind}: ${name}, ${profile}`;
}

function compareResults(before: Results, after: Results): Comparison {
  const old = new Map(before.subjects.map((subject) => [subjectKey(subject), subject]));
  const better: Change[] = [];
  const worse: Change[] = [];
  const unmatched: string[] = [];
  let unclear = 0;
  for (const subject of after.subjects) {
    const previous = old.get(subjectKey(subject));
    if (previous === undefined) {
      unmatched.push(subjectKey(subject));
      continue;
    }
    for (const [key, { label, least, digits }] of Object.entries(METRICS[subject.kind])) {
      const values = { before: previous.metrics[key] ?? [], after: subject.metrics[key] ?? [] };
      if (values.before.length === 0 && values.after.length === 0) {
        continue;
      }
      if (!isClearChange(values.before, values.after, least)) {
        unclear += 1;
        continue;
      }
      const change = {
        subject: `${subject.kind}: ${subject.name}`,
        profile: subject.profile,
        metric: label,
        before: rounded(median(values.before), digits),
        after: rounded(median(values.after), digits),
      };
      (change.after < change.before ? better : worse).push(change);
    }
  }
  return { better, worse, unclear, unmatched };
}

function changeRow({ subject, profile, metric, before, after }: Change): readonly Cell[] {
  const share = before === 0 ? "new" : `${rounded((PERCENT * (after - before)) / before)}%`;
  return [subject, profile, metric, before, after, share];
}

function fewestRuns({ subjects }: Results): number {
  return Math.min(
    ...subjects.flatMap(({ metrics }) => Object.values(metrics).map(({ length }) => length)),
  );
}

function describeComparison(name: string, before: Results, after: Results): string {
  const { better, worse, unclear, unmatched } = compareResults(before, after);
  const headings = ["Name", "Profile", "Metric", "Before", "After", "Change"];
  const parts = [
    sectionText(`Better than ${name}`, headings, better.map(changeRow)),
    sectionText(`Worse than ${name}`, headings, worse.map(changeRow)),
    `No clear change: ${unclear} metrics.`,
  ];
  if (unmatched.length > 0) {
    parts.push(`Not in ${name}:\n${unmatched.join("\n")}`);
  }
  if (Math.min(fewestRuns(before), fewestRuns(after)) < COMPARABLE_RUNS) {
    parts.push(
      `Some were measured fewer than ${COMPARABLE_RUNS} times, which is too few to show a clear change.`,
    );
  }
  return parts.join("\n\n");
}

export { compareResults, describeComparison, describeResults };
