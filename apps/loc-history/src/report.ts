// Renders measured history as one self-contained HTML page: summary tiles,
// a Tests vs. Production Code chart over time, directory breakdown charts for
// both over time, and a directory table at the latest commit. The page loads
// nothing from the network. It takes its text, card and border colors from
// T3 Code's theme variables when a host page sets them, so T3 Code can show
// it inline, and falls back to its own light and dark colors in a browser.
import type { Snapshot } from "./history.ts";

interface ReportInput {
  readonly snapshots: readonly Snapshot[];
  // What was measured, such as the repository folder name.
  readonly repository: string;
  readonly ref: string;
}

type CodeCategory = "production" | "tests";

interface Series {
  readonly name: string;
  // A CSS custom property set in the page style.
  readonly color: string;
  readonly values: readonly number[];
}

interface Chart {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly series: readonly Series[];
}

interface Axis {
  readonly xs: readonly number[];
  readonly ticks: readonly { readonly x: number; readonly label: string }[];
}

// Categorical slots get their hues in this fixed order.
const SLOT_COUNT = 8;
// When more than SLOT_COUNT directories exist, this many are named and the
// rest are folded into Other.
const NAMED_DIRECTORIES = 7;
const PRODUCTION_ROOT = "/apps/web/src";
const TESTS_ROOT = "/apps/web/test";
const OTHER = "Other";
const SHORT_HASH = 9;

// The chart's own units match CSS pixels at T3 Code's reply width.
const WIDTH = 696;
const HEIGHT = 134;
const MARGIN = { top: 10, right: 12, bottom: 24, left: 48 } as const;
const PLOT_WIDTH: number = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT: number = HEIGHT - MARGIN.top - MARGIN.bottom;
const BASELINE: number = MARGIN.top + PLOT_HEIGHT;
const TICK_GAP = 8;
const MAX_Y_TICKS = 4;
const MAX_X_TICKS = 6;
const COMPACT_FROM = 10_000;
const DAY_MS = 86_400_000;
const MONTHS_A_YEAR = 12;
const DAYS_A_WEEK = 7;
const MONTHS_A_QUARTER = 3;
const MONTHS_A_HALF_YEAR = 6;
const MONTHS_IN_FIVE_YEARS = 60;
const QUARTER_OF_TEN = 2.5;
const HALF_OF_TEN = 5;
// An axis step is 1, 2, 2.5 or 5 times a power of ten.
const NICE_STEPS = [1, 2, QUARTER_OF_TEN, HALF_OF_TEN, 10] as const;
const DAY_INTERVALS = [1, 2, DAYS_A_WEEK, 2 * DAYS_A_WEEK] as const;
const MONTH_INTERVALS = [
  1,
  2,
  MONTHS_A_QUARTER,
  MONTHS_A_HALF_YEAR,
  MONTHS_A_YEAR,
  2 * MONTHS_A_YEAR,
  MONTHS_IN_FIVE_YEARS,
] as const;
const DATE_LENGTH = 10;
const MONTH_LENGTH = 7;
const YEAR_LENGTH = 4;
const MONTH_START = 5;
// An agent shows the report by passing the whole page to T3 Code's HTML
// render tool, so the page must stay small: past this many points, it draws
// the last commit of each day, week, month, quarter or year instead.
const MAX_POINTS = 120;
// Tooltips show one line of a subject, so longer subjects are cut.
const SUBJECT_LENGTH = 72;
const WEEK_MS: number = DAYS_A_WEEK * DAY_MS;
// The Unix epoch fell on a Thursday; this shift starts each week on Monday.
const THURSDAY_TO_MONDAY_DAYS = 3;
const WEEK_SHIFT_MS: number = THURSDAY_TO_MONDAY_DAYS * DAY_MS;

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const HTML_SPECIAL = /[&<>"']/gu;
const SCRIPT_UNSAFE = /</gu;

const whole = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const share = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});

function escapeHtml(text: string): string {
  return text.replace(
    HTML_SPECIAL,
    (character) => HTML_ESCAPES[character] ?? character,
  );
}

// Data for a <script type="application/json"> element.
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(SCRIPT_UNSAFE, "\\u003c");
}

function dateOf(iso: string): string {
  return iso.slice(0, DATE_LENGTH);
}

function shortHash(commit: string): string {
  return commit.slice(0, SHORT_HASH);
}

function slotColor(slot: number): string {
  return `var(--series-${(slot % SLOT_COUNT) + 1})`;
}

function round(value: number): string {
  return value.toFixed(1);
}

function niceStep(max: number): number {
  const rough = max / MAX_Y_TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = NICE_STEPS.find((nice) => nice * magnitude >= rough) ?? 10;
  return step * magnitude;
}

function axisNumber(value: number, max: number): string {
  if (max >= COMPACT_FROM) {
    return compact.format(value);
  }
  return whole.format(value);
}

interface TimeTick {
  readonly time: number;
  readonly label: string;
}

function dayTicks(first: number, last: number, days: number): TimeTick[] {
  const ticks: TimeTick[] = [];
  const start = Math.ceil(first / DAY_MS) * DAY_MS;
  for (let time = start; time <= last; time += days * DAY_MS) {
    ticks.push({
      time,
      label: new Date(time).toISOString().slice(0, DATE_LENGTH),
    });
  }
  return ticks;
}

function monthTicks(first: number, last: number, months: number): TimeTick[] {
  const ticks: TimeTick[] = [];
  const start = new Date(first);
  const startMonth =
    start.getUTCFullYear() * MONTHS_A_YEAR + start.getUTCMonth() + 1;
  for (let month = Math.ceil(startMonth / months) * months; ; month += months) {
    const time = Date.UTC(
      Math.floor(month / MONTHS_A_YEAR),
      month % MONTHS_A_YEAR,
      1,
    );
    if (time > last) {
      return ticks;
    }
    ticks.push({
      time,
      label: new Date(time).toISOString().slice(0, MONTH_LENGTH),
    });
  }
}

function timeTicks(first: number, last: number): TimeTick[] {
  for (const days of DAY_INTERVALS) {
    const ticks = dayTicks(first, last, days);
    if (ticks.length <= MAX_X_TICKS) {
      return ticks;
    }
  }
  for (const months of MONTH_INTERVALS) {
    const ticks = monthTicks(first, last, months);
    if (ticks.length <= MAX_X_TICKS) {
      return ticks;
    }
  }
  return [];
}

// Places snapshots along the plot by commit time.
function timeAxis(snapshots: readonly Snapshot[]): Axis {
  const times = snapshots.map((snapshot) => Date.parse(snapshot.date));
  const first = Math.min(...times);
  const last = Math.max(...times);
  const span = last - first;
  function x(time: number): number {
    if (span === 0) {
      return MARGIN.left + PLOT_WIDTH / 2;
    }
    return MARGIN.left + ((time - first) / span) * PLOT_WIDTH;
  }
  return {
    xs: times.map((time) => Number(round(x(time)))),
    ticks: timeTicks(first, last).map((tick) => ({
      x: x(tick.time),
      label: tick.label,
    })),
  };
}

// The snapshots worth drawing: the last one in each pixel column, since
// earlier ones in the same column would be painted over.
function drawnIndexes(xs: readonly number[]): number[] {
  const drawn: number[] = [];
  xs.forEach((x, index) => {
    const next = xs[index + 1];
    if (next === undefined || Math.round(next) !== Math.round(x)) {
      drawn.push(index);
    }
  });
  return drawn;
}

// An area from the baseline up to `tops`, held level between commits, since
// the lines stay the same until the next commit lands.
function stepArea(
  xs: readonly number[],
  drawn: readonly number[],
  tops: readonly number[],
  y: (value: number) => number,
): string {
  const firstX = xs[drawn[0] ?? 0] ?? MARGIN.left;
  const steps = drawn.map(
    (index) => `H${Math.round(xs[index] ?? 0)}V${round(y(tops[index] ?? 0))}`,
  );
  const lastX = xs[drawn.at(-1) ?? 0] ?? firstX;
  return `M${Math.round(firstX)},${BASELINE}${steps.join("")}H${Math.round(lastX)}V${BASELINE}Z`;
}

function legend(series: readonly Series[]): string {
  const items = series.map(
    (item) =>
      `<li><span class="swatch" style="background:${item.color}"></span>${escapeHtml(item.name)}</li>`,
  );
  return `<ul class="legend">${items.join("")}</ul>`;
}

function chartSvg(chart: Chart, axis: Axis): string {
  const { xs, ticks } = axis;
  const drawn = drawnIndexes(xs);
  // Each series' area reaches from the baseline to the top of its layer.
  const layerTops: number[][] = [];
  let below: readonly number[] = xs.map(() => 0);
  for (const item of chart.series) {
    const tops = below.map((value, index) => value + (item.values[index] ?? 0));
    layerTops.push(tops);
    below = tops;
  }
  const peak = Math.max(1, ...below);
  const step = niceStep(peak);
  const yMax = Math.ceil(peak / step) * step;
  function y(value: number): number {
    return BASELINE - (value / yMax) * PLOT_HEIGHT;
  }

  const grid: string[] = [];
  for (let value = 0; value <= yMax; value += step) {
    const at = round(y(value));
    grid.push(
      `<line class="grid" x1="${MARGIN.left}" x2="${WIDTH - MARGIN.right}" y1="${at}" y2="${at}"/>`,
      `<text class="tick" x="${MARGIN.left - TICK_GAP}" y="${at}" text-anchor="end" dominant-baseline="middle">${axisNumber(value, yMax)}</text>`,
    );
  }
  const xLabels = ticks.map(
    (tick) =>
      `<text class="tick" x="${round(tick.x)}" y="${HEIGHT - TICK_GAP}" text-anchor="middle">${tick.label}</text>`,
  );
  // Upper layers first, so each lower layer paints over them, and its
  // surface-colored edge leaves a gap between neighbors.
  const areas = chart.series
    .map(
      (item, index) =>
        `<path class="area" d="${stepArea(xs, drawn, layerTops[index] ?? [], y)}" style="fill:${item.color}"/>`,
    )
    .reverse();

  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${escapeHtml(chart.description)}">
${grid.join("\n")}
${areas.join("\n")}
<line class="axis" x1="${MARGIN.left}" x2="${WIDTH - MARGIN.right}" y1="${BASELINE}" y2="${BASELINE}"/>
${xLabels.join("\n")}
<line class="crosshair" x1="0" x2="0" y1="${MARGIN.top}" y2="${BASELINE}" visibility="hidden"/>
</svg>`;
}

function figure(chart: Chart, axis: Axis): string {
  const data = {
    xs: axis.xs,
    width: WIDTH,
    series: chart.series,
  };
  return `<figure class="chart card" id="${chart.id}" tabindex="0" aria-describedby="${chart.id}-caption">
<figcaption id="${chart.id}-caption"><h2>${escapeHtml(chart.title)}</h2><p>${escapeHtml(chart.description)}</p></figcaption>
${legend(chart.series)}
<div class="plot">
${chartSvg(chart, axis)}
<div class="tooltip" role="status" hidden></div>
</div>
<script type="application/json" class="chart-data">${scriptJson(data)}</script>
</figure>`;
}

function suiteChart(snapshots: readonly Snapshot[]): Chart {
  return {
    id: "tests-vs-production",
    title: "Tests vs. production code",
    description:
      "Production code and test lines over time, stacked at each commit that landed on the branch.",
    series: [
      {
        name: "Production code",
        color: slotColor(0),
        values: snapshots.map((snapshot) => snapshot.production.lines),
      },
      {
        name: "Tests",
        color: slotColor(1),
        values: snapshots.map((snapshot) => snapshot.tests.lines),
      },
    ],
  };
}

function categoryLines(
  snapshot: Snapshot | undefined,
  directory: string,
  category: CodeCategory,
): number {
  const totals = snapshot?.directories.get(directory);
  if (totals === undefined) {
    return 0;
  }
  return totals[category].lines;
}

function directoryTotalLines(snapshot: Snapshot, directory: string): number {
  const totals = snapshot.directories.get(directory);
  if (totals === undefined) {
    return 0;
  }
  return totals.production.lines + totals.tests.lines;
}

function directoriesBySize(snapshot: Snapshot): string[] {
  return [...snapshot.directories.keys()].sort(
    (first, second) =>
      directoryTotalLines(snapshot, second) -
        directoryTotalLines(snapshot, first) || first.localeCompare(second),
  );
}

function isWithinDirectory(name: string, root: string): boolean {
  return name === root || name.startsWith(`${root}/`);
}

function directoryScope(
  snapshots: readonly Snapshot[],
  category: CodeCategory,
): string | undefined {
  let root = TESTS_ROOT;
  if (category === "production") {
    root = PRODUCTION_ROOT;
  }
  const hasScoped = snapshots.some((snapshot) =>
    [...snapshot.directories.entries()].some(
      ([name, totals]) =>
        isWithinDirectory(name, root) && totals[category].lines > 0,
    ),
  );
  if (hasScoped) {
    return root;
  }
  return undefined;
}

function directoryPeaks(
  snapshots: readonly Snapshot[],
  category: CodeCategory,
  scope: string | undefined,
): Map<string, number> {
  const peaks = new Map<string, number>();
  for (const snapshot of snapshots) {
    for (const [name, totals] of snapshot.directories) {
      const inScope = scope === undefined || isWithinDirectory(name, scope);
      const { lines } = totals[category];
      if (inScope && lines > 0) {
        peaks.set(name, Math.max(peaks.get(name) ?? 0, lines));
      }
    }
  }
  return peaks;
}

function selectNamedDirectories(
  snapshots: readonly Snapshot[],
  category: CodeCategory,
  scope: string | undefined,
): {
  readonly named: readonly string[];
  readonly rest: readonly string[];
  readonly hasEarlier: boolean;
  readonly hasSmaller: boolean;
} {
  const latest = snapshots.at(-1);
  const peaks = directoryPeaks(snapshots, category, scope);
  const current = [...peaks.keys()]
    .filter((name) => categoryLines(latest, name, category) > 0)
    .sort(
      (first, second) =>
        categoryLines(latest, second, category) -
          categoryLines(latest, first, category) ||
        (peaks.get(second) ?? 0) - (peaks.get(first) ?? 0) ||
        first.localeCompare(second),
    );
  const hasEarlier = [...peaks.keys()].some(
    (name) => categoryLines(latest, name, category) === 0,
  );
  if (!hasEarlier && current.length <= SLOT_COUNT) {
    return {
      named: current,
      rest: [],
      hasEarlier: false,
      hasSmaller: false,
    };
  }
  const named = current.slice(0, NAMED_DIRECTORIES);
  const picked = new Set<string>(named);
  const rest = [...peaks.keys()].filter((directory) => !picked.has(directory));
  return {
    named,
    rest,
    hasEarlier,
    hasSmaller: current.length > named.length,
  };
}

function directoryChart(
  snapshots: readonly Snapshot[],
  category: CodeCategory,
): Chart {
  const scope = directoryScope(snapshots, category);
  const { named, rest, hasEarlier, hasSmaller } = selectNamedDirectories(
    snapshots,
    category,
    scope,
  );
  const series: Series[] = named.map((name, slot) => ({
    name,
    color: slotColor(slot),
    values: snapshots.map((snapshot) =>
      categoryLines(snapshot, name, category),
    ),
  }));
  if (rest.length > 0) {
    series.push({
      name: OTHER,
      color: "var(--series-other)",
      values: snapshots.map((snapshot) =>
        rest.reduce(
          (sum, name) => sum + categoryLines(snapshot, name, category),
          0,
        ),
      ),
    });
  }
  let label = "Test";
  let title = "Tests by directory";
  let id = "tests-by-directory";
  if (category === "production") {
    label = "Production code";
    title = "Production code by directory";
    id = "production-by-directory";
  }
  let scopeText = "";
  if (scope !== undefined) {
    scopeText = ` in ${scope}`;
  }
  let grouping = "";
  if (hasSmaller && hasEarlier) {
    grouping = `, with smaller and earlier directories grouped under ${OTHER}`;
  } else if (hasEarlier) {
    grouping = `, with earlier directories grouped under ${OTHER}`;
  } else if (hasSmaller) {
    grouping = `, with smaller directories grouped under ${OTHER}`;
  }
  const description = `${label} lines${scopeText} over time by directory, stacked at each commit that landed on the branch${grouping}.`;
  return { id, title, description, series };
}

function statTiles(latest: Snapshot): string {
  const totalLines = latest.production.lines + latest.tests.lines;
  const totalFiles = latest.production.files + latest.tests.files;
  const denominator = Math.max(1, totalLines);
  const tiles = [
    `<div class="tile hero"><p class="label">Lines of code</p><p class="value">${whole.format(totalLines)}</p><p class="note">${whole.format(totalFiles)} files at ${shortHash(latest.commit)}</p></div>`,
    `<div class="tile"><p class="label">Production code</p><p class="value">${whole.format(latest.production.lines)}</p><p class="note">${share.format(latest.production.lines / denominator)} · ${whole.format(latest.production.files)} files</p></div>`,
    `<div class="tile"><p class="label">Tests</p><p class="value">${whole.format(latest.tests.lines)}</p><p class="note">${share.format(latest.tests.lines / denominator)} · ${whole.format(latest.tests.files)} files</p></div>`,
  ];
  return `<section class="tiles" aria-label="Latest commit">${tiles.join("")}</section>`;
}

function categoryTableCard(
  latest: Snapshot,
  root: string,
  category: CodeCategory,
): string {
  let title = `Tests in ${root}`;
  let totalLabel = "tests";
  if (category === "production") {
    title = `Production in ${root}`;
    totalLabel = "production code";
  }
  const entries = [...latest.directories.entries()]
    .filter(
      ([name, totals]) =>
        isWithinDirectory(name, root) && totals[category].lines > 0,
    )
    .sort(
      ([firstName, firstTotals], [secondName, secondTotals]) =>
        secondTotals[category].lines - firstTotals[category].lines ||
        firstName.localeCompare(secondName),
    );
  const scopedTotal = entries.reduce(
    (sum, [, totals]) => sum + totals[category].lines,
    0,
  );
  const denominator = Math.max(1, scopedTotal);
  const rows = entries.map(
    ([name, totals]) =>
      `<tr><th scope="row">${escapeHtml(name)}</th><td>${whole.format(totals[category].lines)}<td>${share.format(totals[category].lines / denominator)}</tr>`,
  );
  const categoryTotal = Math.max(1, latest[category].lines);
  return `<section class="card">
<h2>${title}</h2>
<p>${whole.format(scopedTotal)} lines at ${shortHash(latest.commit)} (${share.format(scopedTotal / categoryTotal)} of ${totalLabel}).</p>
<div class="scroll"><table>
<thead><tr><th scope="col">Directory</th><th scope="col">Lines</th><th scope="col">Share</th></tr></thead>
<tbody>${rows.join("\n")}</tbody>
<tfoot><tr><th scope="row">All ${escapeHtml(root)}</th><td>${whole.format(scopedTotal)}<td>${share.format(1)}</tr></tfoot>
</table></div>
</section>`;
}

function otherDirectoriesCard(latest: Snapshot): string {
  const entries = [...latest.directories.entries()]
    .filter(
      ([name]) =>
        !(
          isWithinDirectory(name, PRODUCTION_ROOT) ||
          isWithinDirectory(name, TESTS_ROOT)
        ),
    )
    .sort(
      ([firstName, firstTotals], [secondName, secondTotals]) =>
        secondTotals.production.lines +
          secondTotals.tests.lines -
          (firstTotals.production.lines + firstTotals.tests.lines) ||
        firstName.localeCompare(secondName),
    );
  if (entries.length === 0) {
    return "";
  }
  let prodSum = 0;
  let testSum = 0;
  const rows = entries.map(([name, totals]) => {
    prodSum += totals.production.lines;
    testSum += totals.tests.lines;
    const combined = totals.production.lines + totals.tests.lines;
    return `<tr><th scope="row">${escapeHtml(name)}</th><td>${whole.format(totals.production.lines)}<td>${whole.format(totals.tests.lines)}<td>${whole.format(combined)}</tr>`;
  });
  return `<section class="card">
<h2>Other directories</h2>
<p>Outside ${escapeHtml(PRODUCTION_ROOT)} and ${escapeHtml(TESTS_ROOT)}.</p>
<div class="scroll"><table>
<thead><tr><th scope="col">Directory</th><th scope="col">Prod</th><th scope="col">Tests</th><th scope="col">Total</th></tr></thead>
<tbody>${rows.join("\n")}</tbody>
<tfoot><tr><th scope="row">Other total</th><td>${whole.format(prodSum)}<td>${whole.format(testSum)}<td>${whole.format(prodSum + testSum)}</tr></tfoot>
</table></div>
</section>`;
}

function directoryTable(latest: Snapshot): string {
  const hasScoped = [...latest.directories.keys()].some(
    (name) =>
      isWithinDirectory(name, PRODUCTION_ROOT) ||
      isWithinDirectory(name, TESTS_ROOT),
  );
  if (hasScoped) {
    const productionCard = categoryTableCard(
      latest,
      PRODUCTION_ROOT,
      "production",
    );
    const testsCard = categoryTableCard(latest, TESTS_ROOT, "tests");
    const otherCard = otherDirectoriesCard(latest);
    return `<div class="tables">${productionCard}<div class="table-stack">${testsCard}${otherCard}</div></div>`;
  }
  const total = Math.max(1, latest.production.lines + latest.tests.lines);
  const rows = directoriesBySize(latest).map((name) => {
    const totals = latest.directories.get(name);
    if (totals === undefined) {
      return "";
    }
    const combined = totals.production.lines + totals.tests.lines;
    return `<tr><th scope="row">${escapeHtml(name)}</th><td>${whole.format(totals.production.lines)}<td>${whole.format(totals.tests.lines)}<td>${whole.format(combined)}<td>${share.format(combined / total)}</tr>`;
  });
  return `<section class="card">
<h2>Directories at ${shortHash(latest.commit)}</h2>
<p>The latest commit, from ${dateOf(latest.date)}: ${escapeHtml(latest.subject)}.</p>
<div class="scroll"><table>
<thead><tr><th scope="col">Directory</th><th scope="col">Production</th><th scope="col">Tests</th><th scope="col">Total</th><th scope="col">Share</th></tr></thead>
<tbody>${rows.join("\n")}</tbody>
<tfoot><tr><th scope="row">All directories</th><td>${whole.format(latest.production.lines)}<td>${whole.format(latest.tests.lines)}<td>${whole.format(latest.production.lines + latest.tests.lines)}<td>${share.format(1)}</tr></tfoot>
</table></div>
</section>`;
}

const METHOD = `<section class="card method">
<h2>How lines are counted</h2>
<p>Each point is one commit on the branch's first-parent line, such as a merged pull request. Files under <code>test/</code>, <code>tests/</code>, <code>__tests__/</code> or <code>e2e/</code> folders, or matching <code>*.test.*</code> or <code>*.spec.*</code>, count as tests; all other recognized source files count as production code.</p>
<p>Directories split <code>/apps/web/src</code> and <code>/apps/web/test</code> one level deep, keep remaining <code>apps/web</code> files under <code>/apps/web</code>, keep other <code>apps/*</code> and top-level folders in their own buckets, and place root files under <code>/</code>. Prose, binary files, files over 1 MiB, lockfiles and generated snapshots are omitted.</p>
</section>`;

// Series hues are the validated categorical palette, stepped for each mode.
// Text, cards and lines use T3 Code's theme variables when they are set.
const LIGHT = `
  --text-primary: var(--foreground, #191919);
  --text-secondary: var(--muted-foreground, #666666);
  --surface-1: var(--card, #ffffff);
  --tooltip-surface: var(--popover, #ffffff);
  --grid: var(--border, #e7e7e7);
  --axis: #c2c2c2;
  --series-1: #257de0;
  --series-2: #f47230;
  --series-3: #00b894;
  --series-4: #f2a600;
  --series-5: #ee7fac;
  --series-6: #008a17;
  --series-7: #6a4ce2;
  --series-8: #ec4647;
  --series-other: #a3a3a3;`;
const DARK = `
  color-scheme: dark;
  --text-primary: var(--foreground, #efefef);
  --text-secondary: var(--muted-foreground, #9c9c9c);
  --surface-1: var(--card, #191919);
  --tooltip-surface: var(--popover, #191919);
  --grid: var(--border, #303030);
  --axis: #474747;
  --series-1: #338ced;
  --series-2: #e76624;
  --series-3: #00a888;
  --series-4: #d28e05;
  --series-5: #e24d8b;
  --series-6: #0aac23;
  --series-7: #9887ef;
  --series-8: #eb6263;
  --series-other: #6b6b6b;`;

const STYLE = `<style>
.loc-report {${LIGHT}
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root:where(:not([data-theme="light"])) .loc-report {${DARK}
  }
}
:root[data-theme="dark"] .loc-report, :root.dark .loc-report {${DARK}
}
.loc-report {
  margin: 0;
  color: var(--text-primary);
  font: 14px/1.45 var(--font-sans, system-ui, -apple-system, "Segoe UI", sans-serif);
}
.loc-report h2 { margin: 0 0 2px; font-size: 15px; }
.loc-report p { margin: 0; }
.loc-report .subtitle, .loc-report figcaption p, .loc-report .card > p,
.loc-report .note, .loc-report .label, .loc-report .legend { color: var(--text-secondary); }
.loc-report > * { max-width: 728px; margin: 0 auto 10px; box-sizing: border-box; }
.loc-report .card {
  background: var(--surface-1);
  border: 1px solid var(--grid);
  border-radius: var(--radius, 8px);
  padding: 12px 14px;
}
.loc-report .chart:focus-visible { outline: 2px solid var(--series-1); outline-offset: 2px; }
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
.tile { background: var(--surface-1); border: 1px solid var(--grid); border-radius: var(--radius, 8px); padding: 10px 14px; }
.tile .value { font-size: 20px; font-weight: 600; }
.tile.hero { grid-column: span 2; }
.tile.hero .value { font-size: 38px; line-height: 1.1; }
.legend { display: flex; flex-wrap: wrap; gap: 2px 12px; margin: 6px 0 4px; padding: 0; list-style: none; font-size: 12px; }
.legend li { display: flex; align-items: center; gap: 5px; }
.swatch { display: inline-block; flex: none; width: 10px; height: 10px; border-radius: 3px; }
.plot { position: relative; }
.plot svg { display: block; width: 100%; height: auto; overflow: visible; touch-action: pan-y; }
.plot .grid { stroke: var(--grid); stroke-width: 1; }
.plot .axis { stroke: var(--axis); stroke-width: 1; }
.plot .tick { fill: var(--text-secondary); font-size: 12px; font-variant-numeric: tabular-nums; }
.plot .area { stroke: var(--surface-1); stroke-width: 2; stroke-linejoin: round; }
.plot .crosshair { stroke: var(--text-primary); stroke-width: 1; }
.tooltip {
  position: absolute; top: 0; z-index: 1; width: max-content; min-width: 220px; max-width: 340px;
  padding: 8px 12px; border: 1px solid var(--grid); border-radius: var(--radius, 8px);
  background: var(--tooltip-surface); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.16);
  pointer-events: none; font-size: 13px;
}
.tooltip[hidden] { display: none; }
.tooltip .head { color: var(--text-secondary); margin-bottom: 4px; }
.tooltip .head span { display: block; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tooltip .row { display: flex; align-items: center; gap: 6px; }
.tooltip .row b { margin-left: auto; padding-left: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
.tooltip .total { border-top: 1px solid var(--grid); margin-top: 4px; padding-top: 4px; }
.tables, .table-stack { display: grid; gap: 10px; align-items: start; }
@media (min-width: 600px) { .tables { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.scroll { overflow-x: auto; margin-top: 6px; }
.loc-report table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: 11.5px; line-height: 1.3; }
.loc-report th, .loc-report td { padding: 1px 6px; border-bottom: 1px solid var(--grid); text-align: right; white-space: nowrap; }
.loc-report th:first-child, .loc-report td:first-child { text-align: left; }
.loc-report thead th, .loc-report tfoot th, .loc-report tfoot td { color: var(--text-secondary); font-weight: 600; }
.loc-report tbody th { font-weight: 400; }
.method { margin-bottom: 0; }
.method p + p { margin-top: 6px; }
</style>`;

// Moves a crosshair and readout over each chart with the pointer or the arrow
// keys. The directory table holds the latest values for readers without either.
const SCRIPT = `<script>
(() => {
  const number = new Intl.NumberFormat("en-US");
  const commits = JSON.parse(document.getElementById("loc-commits").textContent);
  for (const figure of document.querySelectorAll(".loc-report .chart")) {
    const data = JSON.parse(figure.querySelector(".chart-data").textContent);
    const plot = figure.querySelector(".plot");
    const svg = plot.querySelector("svg");
    const line = svg.querySelector(".crosshair");
    const tip = plot.querySelector(".tooltip");
    const last = data.xs.length - 1;
    let current = last;
    function nearest(x) {
      let low = 0;
      let high = last;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (data.xs[middle] < x) { low = middle + 1; } else { high = middle; }
      }
      if (low > 0 && x - data.xs[low - 1] <= data.xs[low] - x) { return low - 1; }
      return low;
    }
    function row(color, name, value, extra) {
      const div = document.createElement("div");
      div.className = "row" + extra;
      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.background = color;
      const label = document.createElement("span");
      label.textContent = name;
      const amount = document.createElement("b");
      amount.textContent = number.format(value);
      div.append(swatch, label, amount);
      return div;
    }
    function show(index) {
      current = index;
      const x = data.xs[index];
      line.setAttribute("x1", x);
      line.setAttribute("x2", x);
      line.setAttribute("visibility", "visible");
      const head = document.createElement("div");
      head.className = "head";
      head.textContent = commits.dates[index] + " · " + commits.hashes[index];
      const subject = document.createElement("span");
      subject.textContent = commits.subjects[index];
      head.append(subject);
      const rows = [head];
      let total = 0;
      for (const series of [...data.series].reverse()) {
        const value = series.values[index];
        total += value;
        rows.push(row(series.color, series.name, value, ""));
      }
      rows.push(row("transparent", "Total", total, " total"));
      tip.replaceChildren(...rows);
      tip.hidden = false;
      const left = x * (svg.getBoundingClientRect().width / data.width);
      let place = left + 12;
      if (place + tip.offsetWidth > plot.clientWidth) { place = left - tip.offsetWidth - 12; }
      tip.style.left = Math.max(0, place) + "px";
    }
    function hide() {
      line.setAttribute("visibility", "hidden");
      tip.hidden = true;
    }
    svg.addEventListener("pointermove", (event) => {
      const box = svg.getBoundingClientRect();
      show(nearest(((event.clientX - box.left) / box.width) * data.width));
    });
    svg.addEventListener("pointerleave", hide);
    figure.addEventListener("focus", () => show(current));
    figure.addEventListener("blur", hide);
    figure.addEventListener("keydown", (event) => {
      const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -last, End: last };
      if (!(event.key in moves)) { return; }
      event.preventDefault();
      show(Math.min(last, Math.max(0, current + moves[event.key])));
    });
  }
})();
</script>`;

interface Period {
  // What one point stands for, such as "week".
  readonly name: string;
  readonly key: (snapshot: Snapshot) => string;
}

// Coarser and coarser periods, for histories too long to draw every commit.
const PERIODS: readonly Period[] = [
  { name: "commit", key: (snapshot: Snapshot): string => snapshot.commit },
  { name: "day", key: (snapshot: Snapshot): string => dateOf(snapshot.date) },
  {
    name: "week",
    key: (snapshot: Snapshot): string =>
      String(Math.floor((Date.parse(snapshot.date) + WEEK_SHIFT_MS) / WEEK_MS)),
  },
  {
    name: "month",
    key: (snapshot: Snapshot): string => snapshot.date.slice(0, MONTH_LENGTH),
  },
  {
    name: "quarter",
    key: (snapshot: Snapshot): string => {
      const month = Number(snapshot.date.slice(MONTH_START, MONTH_LENGTH));
      const quarter = Math.ceil(month / MONTHS_A_QUARTER);
      return `${snapshot.date.slice(0, YEAR_LENGTH)}-${quarter}`;
    },
  },
  {
    name: "year",
    key: (snapshot: Snapshot): string => snapshot.date.slice(0, YEAR_LENGTH),
  },
];

// The snapshots to draw: every commit, or when there are too many to fit
// the page, the last commit of each day, week, month, quarter or year.
function thinned(snapshots: readonly Snapshot[]): {
  readonly points: readonly Snapshot[];
  readonly period: string;
} {
  let points: readonly Snapshot[] = snapshots;
  for (const period of PERIODS) {
    points = snapshots.filter((snapshot, index) => {
      const next = snapshots[index + 1];
      return next === undefined || period.key(next) !== period.key(snapshot);
    });
    if (points.length <= MAX_POINTS) {
      return { points, period: period.name };
    }
  }
  return { points, period: "year" };
}

// A subject short enough for one tooltip line.
function shortSubject(subject: string): string {
  if (subject.length <= SUBJECT_LENGTH) {
    return subject;
  }
  return `${subject.slice(0, SUBJECT_LENGTH - 1).trimEnd()}…`;
}

function reportBody(snapshots: readonly Snapshot[], latest: Snapshot): string {
  const axis = timeAxis(snapshots);
  const commits = {
    dates: snapshots.map((snapshot) => dateOf(snapshot.date)),
    hashes: snapshots.map((snapshot) => shortHash(snapshot.commit)),
    subjects: snapshots.map((snapshot) => shortSubject(snapshot.subject)),
  };
  return [
    statTiles(latest),
    figure(suiteChart(snapshots), axis),
    figure(directoryChart(snapshots, "production"), axis),
    figure(directoryChart(snapshots, "tests"), axis),
    directoryTable(latest),
    METHOD,
    `<script type="application/json" id="loc-commits">${scriptJson(commits)}</script>`,
    SCRIPT,
  ].join("\n");
}

// The whole report as an HTML document. Snapshots come oldest first.
function renderReport(input: ReportInput): string {
  const { snapshots } = input;
  const [first] = snapshots;
  const latest = snapshots.at(-1);
  const where = `${escapeHtml(input.repository)} at ${escapeHtml(input.ref)}`;
  let summary = `${where} has no commits to measure.`;
  let body = "";
  if (first !== undefined && latest !== undefined) {
    const { points, period } = thinned(snapshots);
    summary = `Lines of code in ${where}: ${whole.format(snapshots.length)} commits from ${dateOf(first.date)} to ${dateOf(latest.date)} (${escapeHtml(shortSubject(latest.subject))}).`;
    if (period !== "commit") {
      summary += ` Each point is the last commit of its ${period}.`;
    }
    summary +=
      " To read one point, hover over a chart, or focus it and use the arrow keys.";
    body = reportBody(points, latest);
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lines of code over time: ${escapeHtml(input.repository)}</title>
${STYLE}
</head>
<body class="loc-report">
<p class="subtitle">${summary}</p>
${body}
</body>
</html>
`;
}

export type { ReportInput };
export { renderReport };
