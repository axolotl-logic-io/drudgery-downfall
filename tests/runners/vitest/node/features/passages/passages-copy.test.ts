import { describe, expect, test } from "vitest";
import {
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { PASSAGE_PAGE_COPY } from "@/copy/features/passages/passage-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";

const TASK = sampleTaskId();

describe("passage copy", () => {
  test.for([
    [1, "1 task"],
    [2, "2 tasks"],
  ] as const)("taskCount counts %i", ([count, text]) => {
    expect(PASSAGES_COPY.taskCount(count)).toBe(text);
  });

  test.for([
    [1, "Split into 1 task"],
    [2, "Split into 2 tasks"],
  ] as const)("split.submit counts %i", ([count, text]) => {
    expect(PASSAGES_COPY.split.submit(count)).toBe(text);
  });

  test.for([
    [true, "Uncheck Dentist"],
    [false, "Check off Dentist"],
  ] as const)("toggle when checked off is %s", ([isCheckedOff, text]) => {
    expect(PASSAGES_COPY.toggle("Dentist", isCheckedOff)).toBe(text);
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
    expect(PASSAGES_COPY.changed(change)).toBe(text);
  });

  test.for([
    [
      true,
      "Its task number, repeat, checkmarks and streak won’t carry over to Words.",
    ],
    [false, "It will lose its task number when moved to Words."],
  ] as const)(
    "leavesTasks when it has checkmarks is %s",
    ([hasCheckmarks, text]) => {
      expect(PASSAGES_COPY.leavesTasks("Words", hasCheckmarks)).toBe(text);
    },
  );

  test.for([
    [0, "Tasks will leave Travel for Life."],
    [1, "Tasks and its 1 task will leave Travel for Life."],
    [2, "Tasks and its 2 tasks will leave Travel for Life."],
  ] as const)("passageLeaves counts %i", ([count, text]) => {
    expect(PASSAGES_COPY.passageLeaves("Tasks", "Travel", "Life", count)).toBe(
      text,
    );
  });

  test.for([
    [
      "tally",
      "To count something each day, write its name in Add task above, then select Add.",
    ],
    ["task", "To add a task, write it in Add task above, then select Add."],
  ] as const)("empty for a %s passage", ([kind, text]) => {
    expect(PASSAGE_PAGE_COPY.empty(kind)).toBe(text);
  });
});
