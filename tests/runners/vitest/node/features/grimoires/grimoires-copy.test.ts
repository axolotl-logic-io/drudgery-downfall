import { describe, expect, test } from "vitest";
import {
  GRIMOIRE_MEMBERS_COPY,
  GRIMOIRE_SHARING_COPY,
} from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { GRIMOIRES_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";

describe("grimoire copy", () => {
  test.for([
    ["missing", "A grimoire needs a name."],
    ["multiLine", "Keep the grimoire name on one line."],
    ["tooLong", "Use a shorter name, of at most 80 characters."],
  ] as const)("nameProblem words %s", ([problem, text]) => {
    expect(GRIMOIRES_COPY.nameProblem(problem)).toBe(text);
  });

  test.for([
    [1, "1 grimoire"],
    [2, "2 grimoires"],
  ] as const)("grimoireCount counts %i", ([count, text]) => {
    expect(GRIMOIRES_PAGE_COPY.grimoireCount(count)).toBe(text);
  });

  test.for([
    [1, "1 passage"],
    [2, "2 passages"],
  ] as const)("passageCount counts %i", ([count, text]) => {
    expect(GRIMOIRES_PAGE_COPY.passageCount(count)).toBe(text);
  });

  test.for([
    [1, "1 open task"],
    [2, "2 open tasks"],
  ] as const)("taskCount counts %i", ([count, text]) => {
    expect(GRIMOIRES_PAGE_COPY.taskCount(count)).toBe(text);
  });

  test.for([
    [1, 2, "1 passage · 2 open tasks · today"],
    [2, 1, "2 passages · 1 open task · today"],
  ] as const)("contents counts %i and %i", ([passages, tasks, text]) => {
    expect(GRIMOIRES_PAGE_COPY.contents(passages, tasks, "today")).toBe(text);
  });

  test.for([
    [1, "1 person"],
    [2, "2 people"],
  ] as const)("peopleCount counts %i", ([count, text]) => {
    expect(GRIMOIRE_MEMBERS_COPY.peopleCount(count)).toBe(text);
  });

  test.for([
    [{ kind: "private" }, undefined],
    [{ kind: "shared" }, "Shared"],
    [{ kind: "joined", owner: "Rowan" }, "Shared by Rowan"],
  ] as const)("mark of a grimoire that is %j", ([sharing, text]) => {
    expect(GRIMOIRE_SHARING_COPY.mark(sharing)).toBe(text);
  });

  test.for([
    [{ kind: "private" }, "Fox den"],
    [{ kind: "shared" }, "Fox den (shared)"],
    [{ kind: "joined", owner: "Rowan" }, "Fox den (shared by Rowan)"],
  ] as const)("option for a grimoire that is %j", ([sharing, text]) => {
    expect(GRIMOIRE_SHARING_COPY.option("Fox den", sharing)).toBe(text);
  });

  test.for([
    [true, "“Dentist” is already checked off."],
    [false, "“Dentist” is already in this passage."],
  ] as const)("already when checked off is %s", ([isCheckedOff, text]) => {
    expect(GRIMOIRE_OVERVIEW_COPY.adder.already("Dentist", isCheckedOff)).toBe(
      text,
    );
  });

  test.for([
    ["task", 1, "1 open"],
    ["tally", 1, "1 tally"],
    ["tally", 2, "2 tallies"],
  ] as const)("passageSize of a %s passage with %i", ([kind, count, text]) => {
    expect(GRIMOIRE_OVERVIEW_COPY.passageSize(kind, count)).toBe(text);
  });
});
