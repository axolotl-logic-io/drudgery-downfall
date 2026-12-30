import { describe, expect, test } from "vitest";
import { samplePassageId, sampleTaskId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import { changeStatus } from "@/web/features/passages/change-status.ts";

const TASK = sampleTaskId();

describe("passage text", () => {
  test.for<{ change: TaskChange; text: string | undefined }>([
    {
      change: { kind: "move", id: TASK, destination: samplePassageId() },
      text: undefined,
    },
    { change: { kind: "place", id: TASK }, text: undefined },
    {
      change: { kind: "check", id: TASK, checkedOff: true },
      text: undefined,
    },
    {
      change: { kind: "check", id: TASK, checkedOff: false },
      text: undefined,
    },
    {
      change: { kind: "split", id: TASK, texts: ["Call", "Book"] },
      text: t("taskWords.taskSplit", { count: 2 }),
    },
    { change: { kind: "add", text: "Call" }, text: t("taskWords.taskAdded") },
    {
      change: { kind: "edit", id: TASK, text: "Call" },
      text: t("taskWords.taskEdited"),
    },
    { change: { kind: "remove", id: TASK }, text: t("taskWords.taskRemoved") },
  ])("changed after a $change.kind says $text", ({ change, text }) => {
    expect(changeStatus(t, change, "task")).toBe(text);
  });
});
