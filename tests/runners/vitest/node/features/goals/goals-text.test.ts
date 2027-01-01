import { describe, expect, test } from "vitest";
import { t } from "#tests/shared/site-text.ts";
import { goalOption } from "@/web/features/goals/goal-option.ts";

describe("goal text", () => {
  test.for([
    [{ kind: "private" }, "Fox den"],
    [{ kind: "shared" }, t("goalSharing.options.shared", { name: "Fox den" })],
    [
      { kind: "joined", owner: "Rowan" },
      t("goalSharing.options.joined", { name: "Fox den", owner: "Rowan" }),
    ],
  ] as const)("option for a goal that is %j", ([sharing, text]) => {
    expect(goalOption(t, { id: "fox-den", name: "Fox den", sharing }).label).toBe(text);
  });
});
