import { Box, Text } from "ink";
import type { JSX } from "react";
import {
  type ChartSize,
  columnChart,
  columnWidth,
} from "#src/cli/drudgery-dashboard/base/column-chart.ts";
import { usePosition } from "#src/cli/drudgery-dashboard/base/use-position.ts";
import {
  type Measure,
  measuresOf,
} from "#src/cli/drudgery-dashboard/features/analytics/measures.ts";
import type { Reports } from "#src/cli/drudgery-dashboard/features/analytics/reports.ts";
import type { HealthReport } from "#src/domain/features/analytics/reports.ts";

const CHART_COLOR = "cyan";
const TALLEST_CHART = 12;
const LOWEST_CHART = 2;
// Two blank lines, the problems, and the chart's title and axis.
const OTHER_ROWS = 6;
const GAP = "  ";

function counted(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function Problems({ health }: { readonly health: HealthReport }): JSX.Element {
  const errors = [...health.signedInErrors, ...health.signedOutErrors];
  const added = errors.filter(({ isNew }) => isNew).length;
  return (
    <Text wrap="truncate">
      <Text bold={added > 0} {...(added > 0 ? { color: "red" } : {})}>
        {counted(added, "new error", "new errors")}
      </Text>
      {`, ${counted(errors.length, "error", "errors")} in all, ${counted(
        health.slowPages.length,
        "slow page measure",
        "slow page measures",
      )}`}
    </Text>
  );
}

interface MeasureChartProps {
  readonly measure: Measure;
  readonly starts: readonly string[];
  readonly size: ChartSize;
}

function MeasureChart({
  measure,
  starts,
  size,
}: MeasureChartProps): JSX.Element {
  const peak = String(Math.max(1, ...measure.values));
  const columns = Math.max(1, size.columns - peak.length - GAP.length);
  // When there are more bars than columns, the oldest go.
  const values = measure.values.slice(-columns);
  const shownStarts = starts.slice(-columns);
  const width = values.length * columnWidth(values.length, columns);
  const first = shownStarts.at(0) ?? "";
  const last = shownStarts.at(-1) ?? "";
  const axis = `${first}${last.padStart(Math.max(last.length + 1, width - first.length))}`;
  return (
    <Box flexDirection="column">
      {columnChart(values, { columns, rows: size.rows }).map((line, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a chart's line has no other name
        <Text key={index} wrap="truncate">
          <Text dimColor={true}>
            {`${(index === 0 ? peak : "").padStart(peak.length)}${GAP}`}
          </Text>
          <Text color={CHART_COLOR}>{line}</Text>
        </Text>
      ))}
      <Text dimColor={true} wrap="truncate">
        {`${"0".padStart(peak.length)}${GAP}${"─".repeat(width)}`}
      </Text>
      <Text dimColor={true} wrap="truncate">
        {`${" ".repeat(peak.length)}${GAP}${axis}`}
      </Text>
    </Box>
  );
}

interface OverviewProps {
  readonly reports: Reports;
  readonly period: string;
  readonly size: ChartSize;
}

/** The main numbers, and a chart of the chosen one. */
function Overview({ reports, period, size }: OverviewProps): JSX.Element {
  const measures = measuresOf(reports);
  const position = usePosition({ count: measures.length, page: 1 });
  const chosen = measures[position];
  const nameWidth = Math.max(...measures.map(({ name }) => name.length));
  const totalWidth = Math.max(
    ...measures.map(({ total }) => String(total).length),
  );
  const chartRows = Math.min(
    TALLEST_CHART,
    size.rows - measures.length - OTHER_ROWS,
  );
  return (
    <Box flexDirection="column">
      {measures.map(({ name, total, values }) => (
        <Text key={name} wrap="truncate">
          <Text inverse={name === chosen?.name}>
            {`${name === chosen?.name ? "›" : " "} ${name.padEnd(nameWidth)}${GAP}${String(total).padStart(totalWidth)}`}
          </Text>
          <Text color={CHART_COLOR}>
            {`${GAP}${columnChart(values, { columns: values.length, rows: 1 }).join("")}`}
          </Text>
        </Text>
      ))}
      <Box marginTop={1}>
        <Problems health={reports.health} />
      </Box>
      {chosen !== undefined && chartRows >= LOWEST_CHART ? (
        <Box flexDirection="column" marginTop={1}>
          <Text
            bold={true}
            wrap="truncate"
          >{`${chosen.name} by ${period}`}</Text>
          <MeasureChart
            measure={chosen}
            size={{ columns: size.columns, rows: chartRows }}
            starts={reports.starts}
          />
        </Box>
      ) : null}
    </Box>
  );
}

export { Overview };
