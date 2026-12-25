import { describe, expect, test } from "vitest";
import {
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { changeStatus } from "@/components/features/passages/change-status.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";

const TASK = sampleTaskId();
const NEXT_NUMBER = 9;

describe("passage text", () => {
  test.for([
    [true, "Uncheck Dentist"],
    [false, "Check off Dentist"],
  ] as const)("toggle when checked off is %s", ([isCheckedOff, text]) => {
    expect(
      t("passages.toggle", {
        text: "Dentist",
        checkedOff: String(isCheckedOff),
      }),
    ).toBe(text);
  });

  test.for<{ change: TaskChange; text: string | undefined }>([
    {
      change: { kind: "move", id: TASK, destination: samplePassageId() },
      text: undefined,
    },
    { change: { kind: "place", id: TASK }, text: undefined },
    {
      change: { kind: "check", id: TASK, checkedOff: true },
      text: "Task checked off.",
    },
    {
      change: { kind: "check", id: TASK, checkedOff: false },
      text: "Task unchecked.",
    },
    {
      change: { kind: "split", id: TASK, texts: ["Call", "Book"] },
      text: "Task split into 2 tasks.",
    },
    { change: { kind: "add", text: "Call" }, text: "Task added." },
    { change: { kind: "edit", id: TASK, text: "Call" }, text: "Task edited." },
    { change: { kind: "remove", id: TASK }, text: "Task removed." },
  ])("changed after a $change.kind says $text", ({ change, text }) => {
    expect(changeStatus(t, change, "task")).toBe(text);
  });

  test.for([
    [
      "plain",
      "In Life it becomes task #9.",
      "It will lose its task number when moved to Words.",
    ],
    [
      "checkedOff",
      "In Life it becomes task #9. Its checkmark comes with it.",
      "Its task number and checkmark won’t carry over to Words.",
    ],
    [
      "recurring",
      "In Life it becomes task #9. Its repeat, checkmarks and streak come with it.",
      "Its task number, repeat, checkmarks and streak won’t carry over to Words.",
    ],
  ] as const)("a move's hints for a %s task", ([kind, arrives, leaves]) => {
    expect(
      t(`passages.newTaskNumber.${kind}`, {
        name: "Life",
        number: NEXT_NUMBER,
      }),
    ).toBe(arrives);
    expect(t(`passages.leavesTasks.${kind}`, { name: "Words" })).toBe(leaves);
  });

  test("a move out of a grimoire counts a tally passage's tallies", () => {
    expect(
      t("tallyWords.passageLeaves", {
        name: "Counts",
        from: "Travel",
        to: "Life",
        count: 2,
      }),
    ).toBe("Counts and its 2 tallies will leave Travel for Life.");
  });
});
