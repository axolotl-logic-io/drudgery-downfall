import { Box, Text, useApp, useInput, useWindowSize } from "ink";
import { type JSX, useState } from "react";
import { reportHeading } from "#src/cli/drudgery/features/analytics/report-options.ts";
import type { ChartSize } from "#src/cli/drudgery-dashboard/base/column-chart.ts";
import { useAnswer } from "#src/cli/drudgery-dashboard/base/use-answer.ts";
import { ErrorView } from "#src/cli/drudgery-dashboard/features/analytics/error-view.tsx";
import { FeedbackView } from "#src/cli/drudgery-dashboard/features/analytics/feedback-view.tsx";
import { Overview } from "#src/cli/drudgery-dashboard/features/analytics/overview.tsx";
import {
  type DashboardChoices,
  RANGE_NAMES,
  RANGES,
  type Range,
  type Reports,
  readReports,
} from "#src/cli/drudgery-dashboard/features/analytics/reports.ts";
import { TableView } from "#src/cli/drudgery-dashboard/features/analytics/table-view.tsx";
import {
  type Details,
  TABLES,
} from "#src/cli/drudgery-dashboard/features/analytics/tables.ts";

// The overview comes first, so a table's tab is one after its own place.
const TABS: readonly string[] = ["Overview", ...TABLES.map(({ name }) => name)];
// The tabs, the heading, two blank lines, the status, and the keys.
const OTHER_ROWS = 6;

/** The place after this one, or before it. The ends meet. */
function neighbor(place: number, count: number, step: number): number {
  return (place + step + count) % count;
}

function nextRange(range: Range): Range {
  const place = neighbor(RANGE_NAMES.indexOf(range), RANGE_NAMES.length, 1);
  return RANGE_NAMES[place] ?? range;
}

function keysText(tab: number, isOpen: boolean): string {
  const keys = isOpen
    ? ["↑↓ scroll", "Esc back"]
    : [
        tab === 0 ? "↑↓ chart" : "↑↓ row",
        ...(TABLES[tab - 1]?.hasDetails === true ? ["Enter details"] : []),
      ];
  return [
    "←→ tab",
    ...keys,
    "q quit",
    "s range",
    "a admins",
    "t tests",
    "r refresh",
  ].join("  ");
}

function Tabs({ current }: { readonly current: number }): JSX.Element {
  return (
    <Text wrap="truncate">
      {TABS.map((name, tab) => (
        <Text key={name}>
          {tab === 0 ? "" : " "}
          <Text bold={tab === current} inverse={tab === current}>
            {`${tab + 1} ${name}`}
          </Text>
        </Text>
      ))}
    </Text>
  );
}

interface StatusProps {
  readonly readAtMs: number;
  readonly problem: string | undefined;
  readonly isLoading: boolean;
}

function Status({ readAtMs, problem, isLoading }: StatusProps): JSX.Element {
  const updated = `Updated at ${new Date(readAtMs).toLocaleTimeString()}`;
  if (isLoading) {
    return <Text dimColor={true}>{`${updated}. Loading…`}</Text>;
  }
  return problem === undefined ? (
    <Text dimColor={true}>{updated}</Text>
  ) : (
    <Text color="red" wrap="truncate">{`${updated}. ${problem}`}</Text>
  );
}

interface BodyProps {
  readonly tab: number;
  readonly reports: Reports;
  readonly period: string;
  readonly size: ChartSize;
  readonly opened: Details | undefined;
  readonly firstChosen: number;
  readonly onOpen: (details: Details, row: number) => void;
  readonly onClose: () => void;
}

/** The chosen tab, or the details that were opened in it. */
function Body({
  tab,
  reports,
  period,
  size,
  opened,
  firstChosen,
  onOpen,
  onClose,
}: BodyProps): JSX.Element {
  if (opened?.kind === "error") {
    return (
      <ErrorView errorId={opened.id} height={size.rows} onClose={onClose} />
    );
  }
  if (opened?.kind === "feedback") {
    return (
      <FeedbackView height={size.rows} onClose={onClose} sent={opened.sent} />
    );
  }
  const parts = TABLES[tab - 1];
  return parts === undefined ? (
    <Overview period={period} reports={reports} size={size} />
  ) : (
    <TableView
      key={tab}
      firstChosen={firstChosen}
      onOpen={onOpen}
      size={size}
      table={parts.tableOf(reports)}
    />
  );
}

interface DashboardProps {
  /** The site's name, such as drudgery.fun. */
  readonly site: string;
  readonly start: DashboardChoices;
}

/** The whole screen. */
function Dashboard({ site, start }: DashboardProps): JSX.Element {
  const { exit } = useApp();
  const { columns, rows } = useWindowSize();
  const [choices, setChoices] = useState<DashboardChoices>(start);
  const [tab, setTab] = useState<number>(0);
  const [opened, setOpened] = useState<Details | undefined>(undefined);
  const [row, setRow] = useState<number>(0);
  const reports = useAnswer(readReports, choices);

  function openTab(next: number): void {
    setTab(next);
    setOpened(undefined);
    setRow(0);
  }

  function open(details: Details, from: number): void {
    setOpened(details);
    setRow(from);
  }

  useInput((input, key) => {
    const numbered = TABS.findIndex((_, place) => String(place + 1) === input);
    if (key.leftArrow || key.rightArrow) {
      openTab(neighbor(tab, TABS.length, key.leftArrow ? -1 : 1));
    } else if (numbered !== -1) {
      openTab(numbered);
    } else if (input === "s") {
      setChoices({
        ...choices,
        since: nextRange(choices.since),
      });
    } else if (input === "a") {
      setChoices({ ...choices, excludeAdmins: !choices.excludeAdmins });
    } else if (input === "t") {
      setChoices({ ...choices, includeTests: !choices.includeTests });
    } else if (input === "r") {
      reports.refresh();
    } else if (input === "q") {
      exit();
    }
  });

  const { name, period } = RANGES[choices.since];
  const { value, problem } = reports;
  const size = { columns, rows: Math.max(1, rows - OTHER_ROWS) };
  const heading =
    value === undefined
      ? name
      : `${name}. ${reportHeading(value.health.since, choices)}`;
  return (
    <Box flexDirection="column" height={rows} overflow="hidden" width={columns}>
      <Tabs current={tab} />
      <Text dimColor={true} wrap="truncate">{`${site}  ${heading}`}</Text>
      <Box
        flexDirection="column"
        flexShrink={0}
        height={size.rows}
        marginY={1}
        overflow="hidden"
      >
        {value === undefined ? (
          <Text>{problem ?? "Loading…"}</Text>
        ) : (
          <Body
            firstChosen={row}
            onClose={(): void => {
              setOpened(undefined);
            }}
            onOpen={open}
            opened={opened}
            period={period}
            reports={value}
            size={size}
            tab={tab}
          />
        )}
      </Box>
      {value === undefined ? (
        <Text> </Text>
      ) : (
        <Status
          isLoading={reports.isLoading}
          problem={problem}
          readAtMs={value.readAtMs}
        />
      )}
      <Text dimColor={true} wrap="truncate">
        {keysText(tab, opened !== undefined)}
      </Text>
    </Box>
  );
}

export { Dashboard };
