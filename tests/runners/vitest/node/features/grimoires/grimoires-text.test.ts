import { describe, expect, test } from "vitest";
import { t } from "#tests/shared/site-text.ts";
import { grimoireOption } from "@/client/features/grimoires/grimoire-option.ts";

describe("grimoire text", () => {
  test.for([
    [{ kind: "private" }, "Fox den"],
    [
      { kind: "shared" },
      t("grimoireSharing.options.shared", { name: "Fox den" }),
    ],
    [
      { kind: "joined", owner: "Rowan" },
      t("grimoireSharing.options.joined", { name: "Fox den", owner: "Rowan" }),
    ],
  ] as const)("option for a grimoire that is %j", ([sharing, text]) => {
    expect(
      grimoireOption(t, { id: "fox-den", name: "Fox den", sharing }).label,
    ).toBe(text);
  });
});
