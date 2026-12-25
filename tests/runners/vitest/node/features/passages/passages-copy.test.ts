import { describe, expect, test } from "vitest";
import {
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { TaskChange } from "@/domain/features/passages/task.ts";

const TASK = sampleTaskId();
const NEXT_NUMBER = 9;

describe("passage copy", () => {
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
    expect(PASSAGES_COPY.changed(change, "task")).toBe(text);
  });

  test.for([
    {
      recurring: false,
      checkedOff: false,
      arrives: "In Life it becomes task #9.",
      leaves: "It will lose its task number when moved to Words.",
    },
    {
      recurring: false,
      checkedOff: true,
      arrives: "In Life it becomes task #9. Its checkmark comes with it.",
      leaves: "Its task number and checkmark won’t carry over to Words.",
    },
    ...[false, true].map((checkedOff) => ({
      recurring: true,
      checkedOff,
      arrives:
        "In Life it becomes task #9. Its repeat, checkmarks and streak come with it.",
      leaves:
        "Its task number, repeat, checkmarks and streak won’t carry over to Words.",
    })),
  ])(
    "a move's hints when recurring is $recurring and checkedOff is $checkedOff",
    ({ arrives, leaves, ...task }) => {
      expect(PASSAGES_COPY.newTaskNumber("Life", NEXT_NUMBER, task)).toBe(
        arrives,
      );
      expect(PASSAGES_COPY.leavesTasks("Words", task)).toBe(leaves);
    },
  );

  test("passageLeaves names an empty passage without a count", () => {
    const passage = { name: "Tasks", type: "task" } as const;

    expect(PASSAGES_COPY.passageLeaves(passage, "Travel", "Life", 0)).toBe(
      "Tasks will leave Travel for Life.",
    );
  });

  test("passageLeaves counts a tally passage's tallies", () => {
    const passage = { name: "Counts", type: "tally" } as const;

    expect(PASSAGES_COPY.passageLeaves(passage, "Travel", "Life", 2)).toBe(
      "Counts and its 2 tallies will leave Travel for Life.",
    );
  });
});
