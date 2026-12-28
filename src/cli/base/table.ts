import { cleanLine } from "./clean-text.ts";

const COLUMN_GAP = "  ";

type Cell = number | string;

// Numbers line up on the right, and text on the left.
function tableText(
  headings: readonly string[],
  rows: readonly (readonly Cell[])[],
): string {
  const lines = [headings, ...rows].map((cells) =>
    cells.map((cell) => cleanLine(String(cell))),
  );
  const widths = headings.map((_: string, column: number) =>
    Math.max(...lines.map((cells) => (cells[column] ?? "").length)),
  );
  const areNumbers = headings.map((_: string, column: number) =>
    rows.every((row) => typeof row[column] === "number"),
  );
  return lines
    .map((cells) =>
      cells
        .map((cell, column) => {
          const width = widths[column] ?? 0;
          return areNumbers[column] === true
            ? cell.padStart(width)
            : cell.padEnd(width);
        })
        .join(COLUMN_GAP)
        .trimEnd(),
    )
    .join("\n");
}

function sectionText(
  title: string,
  headings: readonly string[],
  rows: readonly (readonly Cell[])[],
): string {
  return `${title}\n${rows.length === 0 ? "None." : tableText(headings, rows)}`;
}

export type { Cell };
export { sectionText, tableText };
