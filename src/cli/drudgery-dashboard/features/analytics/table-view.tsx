import { Box, Text, useInput } from "ink";
import type { JSX } from "react";
import { tableText } from "#src/cli/drudgery/base/table.ts";
import { ChosenRows } from "#src/cli/drudgery-dashboard/base/chosen-rows.tsx";
import type { ChartSize } from "#src/cli/drudgery-dashboard/base/column-chart.ts";
import { usePosition } from "#src/cli/drudgery-dashboard/base/use-position.ts";
import type {
  Details,
  ReportTable,
} from "#src/cli/drudgery-dashboard/features/analytics/tables.ts";

// The sentence about the table, a blank line, and the column headings.
const OTHER_ROWS = 3;

interface TableViewProps {
  readonly table: ReportTable;
  readonly size: ChartSize;
  readonly firstChosen: number;
  /** Gets the row too, to come back to. */
  readonly onOpen: (details: Details, row: number) => void;
}

/** One of the reports, as a table that scrolls. */
function TableView({
  table,
  size,
  firstChosen,
  onOpen,
}: TableViewProps): JSX.Element {
  const { about, headings, rows, details } = table;
  const height = Math.max(1, size.rows - OTHER_ROWS);
  const chosen = usePosition({ count: rows.length, page: height }, firstChosen);
  useInput((_input, key) => {
    const opened = details?.[chosen];
    if (key.return && opened !== undefined) {
      onOpen(opened, chosen);
    }
  });
  const [heading = "", ...lines] = tableText(headings, rows).split("\n");
  const place = rows.length > height ? ` ${chosen + 1} of ${rows.length}` : "";
  return (
    <Box flexDirection="column">
      <Text wrap="truncate">
        {about}
        <Text dimColor={true}>{place}</Text>
      </Text>
      <Box marginTop={1}>
        {rows.length === 0 ? (
          <Text>None.</Text>
        ) : (
          <ChosenRows
            chosen={chosen}
            heading={heading}
            height={height}
            rows={lines}
          />
        )}
      </Box>
    </Box>
  );
}

export { TableView };
