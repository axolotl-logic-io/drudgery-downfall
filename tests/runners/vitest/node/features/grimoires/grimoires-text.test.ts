import { describe, expect, test } from "vitest";
import { t } from "#tests/shared/site-text.ts";
import { grimoireOption } from "@/components/features/grimoires/grimoire-option.ts";

describe("grimoire text", () => {
  test.for([
    [1, 2, "1 passage · 2 open tasks · today"],
    [2, 1, "2 passages · 1 open task · today"],
  ] as const)("contents counts %i and %i", ([passages, tasks, text]) => {
    expect(
      t("grimoiresPage.contents", { passages, tasks, activity: "today" }),
    ).toBe(text);
  });

  test.for([
    [{ kind: "private" }, "Fox den"],
    [{ kind: "shared" }, "Fox den (shared)"],
    [{ kind: "joined", owner: "Rowan" }, "Fox den (shared by Rowan)"],
  ] as const)("option for a grimoire that is %j", ([sharing, text]) => {
    expect(
      grimoireOption(t, { id: "fox-den", name: "Fox den", sharing }).label,
    ).toBe(text);
  });

  test.for([
    [true, "“Dentist” is already checked off."],
    [false, "“Dentist” is already in this passage."],
  ] as const)("already when checked off is %s", ([isCheckedOff, text]) => {
    expect(
      t("grimoireOverview.adder.already", {
        text: "Dentist",
        checkedOff: String(isCheckedOff),
      }),
    ).toBe(text);
  });

  test.for([
    [1, "1 tally"],
    [2, "2 tallies"],
  ] as const)("the size of a tally passage with %i", ([count, text]) => {
    expect(t("tallyWords.passageSize", { count })).toBe(text);
  });
});
