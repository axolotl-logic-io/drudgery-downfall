import { describe, expect, test } from "vitest";
import { savedParagraph } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readPassageSummaries,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";

async function addTask(
  owner: User,
  goalId: GoalId,
  passageId: PassageId,
  text: string,
): Promise<void> {
  await writePassageContents(owner.id, goalId, passageId, {
    kind: "add",
    text,
  });
}

async function addParagraph(owner: User, essay: EssayAddress, content: string): Promise<void> {
  savedParagraph(
    await saveParagraph(owner.id, essay, {
      place: { kind: "end" },
      text: content,
    }),
  );
}

describe("a goal's passage summaries", () => {
  test("hold what each passage of every kind holds, empty passages included", async () => {
    const owner = await testUser();
    const { id: goalId } = await testData(owner).goal();
    const { tallies: counts } = await startingPassages(owner.id, goalId);
    const drafted = await testEssay(owner.id, goalId, "River towns");
    await testEssay(owner.id, goalId, "Not started");
    await addParagraph(owner, drafted, "Water rose a foot.");
    await addParagraph(owner, drafted, "It fell by morning.");
    const { tasks } = await startingPassages(owner.id, goalId);
    await addTask(owner, goalId, tasks.id, "Find a map");
    await addTask(owner, goalId, counts.id, "Words written");
    await addTask(owner, goalId, tasks.id, "Call Ana");
    await addTask(owner, goalId, tasks.id, "Return the books");
    const folio = await readPassageSummaries(owner.id, goalId);

    expect(
      folio?.passages.map(({ passage, content }) => ({
        type: passage.type,
        name: passage.name,
        ...(content.kind === "list" && {
          tasks: content.contents.map(({ text }) => text),
        }),
        ...(content.kind === "essay" && { words: content.essay.words }),
      })),
    ).toStrictEqual([
      { type: "habit", name: null, tasks: [] },
      {
        type: "task",
        name: null,
        tasks: ["Find a map", "Call Ana", "Return the books"],
      },
      { type: "tally", name: null, tasks: ["Words written"] },
      { type: "essay", name: "River towns", words: 8 },
      { type: "essay", name: "Not started", words: 0 },
    ]);
    expect(folio?.tallies?.tallies.map(({ text }) => text)).toStrictEqual(["Words written"]);
  });
});
