const COLUMN_GAP = "  ";

type Cell = number | string;

// Numbers line up on the right, and text on the left.
function printTable(
  headings: readonly string[],
  rows: readonly (readonly Cell[])[],
): void {
  const widths = headings.map((heading, column) =>
    Math.max(
      heading.length,
      ...rows.map((row) => String(row[column] ?? "").length),
    ),
  );
  const areNumbers = headings.map((_: string, column: number) =>
    rows.every((row) => typeof row[column] === "number"),
  );
  function line(cells: readonly Cell[]): string {
    return cells
      .map((cell, column) => {
        const width = widths[column] ?? 0;
        return areNumbers[column] === true
          ? String(cell).padStart(width)
          : String(cell).padEnd(width);
      })
      .join(COLUMN_GAP)
      .trimEnd();
  }
  for (const cells of [headings, ...rows]) {
    console.log(line(cells));
  }
}

function printSection(
  title: string,
  headings: readonly string[],
  rows: readonly (readonly Cell[])[],
): void {
  console.log(`\n${title}`);
  if (rows.length === 0) {
    console.log("None.");
  } else {
    printTable(headings, rows);
  }
}

export { printSection, printTable };
