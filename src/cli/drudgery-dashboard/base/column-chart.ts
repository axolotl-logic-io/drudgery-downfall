const PARTS = [" ", "▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"] as const;
const FULL: number = PARTS.length - 1;
const WIDEST_COLUMN = 12;
const WIDEST_BAR = 6;

interface ChartSize {
  readonly columns: number;
  readonly rows: number;
}

/** How many characters each value gets. */
function columnWidth(values: number, columns: number): number {
  return Math.min(WIDEST_COLUMN, Math.max(1, Math.floor(columns / values)));
}

/** Draws a bar for each value, as lines from the top down. */
function columnChart(
  values: readonly number[],
  { columns, rows }: ChartSize,
): readonly string[] {
  const width = columnWidth(values.length, columns);
  const bar = Math.max(1, Math.min(WIDEST_BAR, width - 1));
  const peak = Math.max(1, ...values);
  const heights = values.map((value) =>
    // A small value still shows.
    value === 0 ? 0 : Math.max(1, Math.round((value / peak) * rows * FULL)),
  );
  return Array.from({ length: rows }, (_, line) => {
    const below = (rows - 1 - line) * FULL;
    return heights
      .map((height) => {
        const part = PARTS[Math.min(FULL, Math.max(0, height - below))] ?? " ";
        return part.repeat(bar).padEnd(width);
      })
      .join("");
  });
}

export type { ChartSize };
export { columnChart, columnWidth };
