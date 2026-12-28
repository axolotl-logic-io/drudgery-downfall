import { describe, expect, test } from "vitest";
import { columnChart } from "@/cli/drudgery-dashboard/base/column-chart.ts";

describe(columnChart, () => {
  test("scales the bars to the highest value", () => {
    expect(columnChart([0, 4, 8], { columns: 6, rows: 2 })).toStrictEqual([
      "    █ ",
      "  █ █ ",
    ]);
  });

  test("still shows a value that is too small for the scale", () => {
    expect(columnChart([1, 1000], { columns: 2, rows: 1 })).toStrictEqual([
      "▁█",
    ]);
  });

  test("draws nothing when every value is zero", () => {
    expect(columnChart([0, 0], { columns: 2, rows: 1 })).toStrictEqual(["  "]);
  });
});
