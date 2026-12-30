import { describe, expect, test } from "vitest";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import { TASK_ID } from "@/domain/features/passages/task.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";
import type { PassageSummary } from "@/shared/features/passages/passage-summary.ts";
import { passageSize } from "@/web/features/passages/passage-summary.ts";

const GRIMOIRE = GRIMOIRE_ID.parse("3f6c2a1e-8b4d-4c5e-9f0a-1b2c3d4e5f60");
const TASKS = PASSAGE_ID.parse("1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d");
const IDEAS = PASSAGE_ID.parse("2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e");
const QUOTES = PASSAGE_ID.parse("3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f");

const OPEN_QUOTE = sampleTask({
  id: TASK_ID.parse("5e6f7a8b-9c0d-4e1f-8a3b-4c5d6e7f8091"),
  text: "“Third places are the heart of a community.”",
});
const DONE_TASK = sampleTask({
  id: TASK_ID.parse("6f7a8b9c-0d1e-4f2a-9b4c-5d6e7f8091a2"),
  text: "Find the Oldenburg quote",
  checkedOff: true,
});
const OTHER_QUOTE = sampleTask({
  id: TASK_ID.parse("7a8b9c0d-1e2f-4a3b-8c5d-6e7f8091a2b3"),
  text: "“Bowling alone.”",
});

const QUOTES_FOLIO: PassageSummary = {
  passage: samplePassage({ id: QUOTES, name: "Quotes" }),
  content: { kind: "list", contents: [OPEN_QUOTE, OTHER_QUOTE] },
  href: grimoirePath(GRIMOIRE, QUOTES),
};
const TASKS_FOLIO: PassageSummary = {
  passage: samplePassage({ id: TASKS, name: "Tasks" }),
  content: { kind: "list", contents: [DONE_TASK] },
  href: grimoirePath(GRIMOIRE, TASKS),
};
const ESSAY_FOLIO: PassageSummary = {
  passage: samplePassage({
    id: IDEAS,
    name: "Last Bottle of Beer on the Wall",
    type: "essay",
  }),
  href: grimoirePath(GRIMOIRE, IDEAS),
  content: {
    kind: "essay",
    essay: { words: 44, paragraphs: 1, sections: ["Third places"] },
  },
};

describe("a passage's size in the All passages table", () => {
  test("counts a task passage's open tasks", () => {
    expect(passageSize(t, QUOTES_FOLIO)).toBe(t("taskWords.passageSize", { count: 2 }));
    expect(passageSize(t, TASKS_FOLIO)).toBe(t("taskWords.passageSize", { count: 0 }));
  });

  test("counts an essay's words", () => {
    expect(passageSize(t, ESSAY_FOLIO)).toBe(t("essay.words", { count: 44 }));
  });
});
