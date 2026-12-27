import { describe, expect, test } from "vitest";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import {
  savedPassage,
  testData,
} from "#tests/shared/test-database/data-test-kit.ts";
import {
  readPassages,
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  listQuickAddGrimoiresAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import type { QuickAddGrimoires } from "@/domain/features/quick-add/quick-add.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { ownerWithGrimoire } from "./quick-add-test-kit.ts";

async function offeredGrimoires(): Promise<QuickAddGrimoires["grimoires"]> {
  const answer = await listQuickAddGrimoiresAction();
  requireTestCondition(answer.kind === "saved", "Nothing was offered");
  return answer.grimoires;
}

describe("what Quick Add offers and saves", () => {
  test("a grimoire's passages are offered, and text on two lines is refused for a task passage", async () => {
    const { owner, grimoire } = await ownerWithGrimoire("Pottery");
    const [offered] = await offeredGrimoires();
    const ideas = offered?.passages.find(({ name }) => name === "Ideas");
    requireTestCondition(ideas !== undefined, "Ideas was not offered");

    expect(offered).toMatchObject({
      id: grimoire.id,
      passages: [
        { name: "Tasks", type: "task" },
        { name: "Ideas", type: "task" },
      ],
    });

    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId: ideas.id,
        text: "Clay\nGlaze",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: "Keep the task on one line.",
    });
    await expect(
      readTasksNow(owner.id, grimoire.id, ideas.id),
    ).resolves.toStrictEqual([]);
  });

  test("a task can go in a new passage, which isn't made when its name is taken or its grimoire is deleted", async () => {
    const { owner, grimoire } = await ownerWithGrimoire("Pottery");
    const request = {
      grimoireId: grimoire.id,
      newPassage: " Studio ",
      text: "Mix the slip",
      checkedOff: true,
    };
    const saved = await saveQuickAddAction(request);
    requireTestCondition(
      saved.kind === "saved" && saved.newPassage !== undefined,
      "No passage was made",
    );
    const { newPassage } = saved;

    expect(newPassage).toMatchObject({ name: "Studio", type: "task" });
    expect(saved).toStrictEqual({
      ...savedWithHistory(grimoire.id, newPassage.id, 2),
      newPassage,
    });
    await expect(
      readTasksNow(owner.id, grimoire.id, newPassage.id),
    ).resolves.toMatchObject([
      { text: "Mix the slip", taskNumber: 1, checkedOff: true },
    ]);

    await expect(
      saveQuickAddAction({ ...request, newPassage: "studio" }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.nameTaken", { grimoire: "Pottery", passage: "Studio" }),
    });

    const passages = await readPassages(owner.id, grimoire.id);

    expect(passages.map(({ name }) => name)).toStrictEqual([
      "Tasks",
      "Ideas",
      "Studio",
    ]);

    await changeGrimoireStatus(owner.id, grimoire.id, "deleted");

    await expect(
      saveQuickAddAction({ ...request, newPassage: "Kiln" }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("grimoire.unavailable"),
    });
  });

  test("deleted grimoires stay out of Quick Add", async () => {
    const { owner, grimoire: active } = await ownerWithGrimoire("Pottery");
    const deleted = await testData(owner).grimoire("Old mugs");
    await changeGrimoireStatus(owner.id, deleted.id, "deleted");

    expect((await offeredGrimoires()).map(({ id }) => id)).toStrictEqual([
      active.id,
    ]);

    const { tasks: passage } = await startingPassages(owner.id, deleted.id);

    await expect(
      saveQuickAddAction({
        grimoireId: deleted.id,
        passageId: passage.id,
        text: "Too late",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.changeProblems.inactive"),
    });
    await expect(
      readTasksNow(owner.id, deleted.id, passage.id),
    ).resolves.toStrictEqual([]);
  });

  test("empty or over-long text is refused with its reason", async () => {
    const { owner, grimoire } = await ownerWithGrimoire("Pottery");
    const counts = await savedPassage(owner.id, grimoire.id, {
      name: "Counts",
      type: "tally",
    });
    const passageId = counts.id;
    const target = { grimoireId: grimoire.id, passageId };

    await expect(
      saveQuickAddAction({ ...target, text: " \n\t " }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("quickAdd.problem", { problem: "missing", max: TASK_LINE_MAX }),
    });
    await expect(
      saveQuickAddAction({
        ...target,
        text: "a".repeat(TASK_LINE_MAX + 1),
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: "Quick Add takes at most 200 characters. Shorten it.",
    });
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toStrictEqual([]);

    const longest = "a".repeat(TASK_LINE_MAX);

    await expect(
      saveQuickAddAction({ ...target, text: `  ${longest}  ` }),
    ).resolves.toStrictEqual(savedWithHistory(grimoire.id, passageId, 1));
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ text: longest }]);
  });

  test("a text that the passage has is refused, naming its task", async () => {
    const { owner, grimoire, passageId } = await ownerWithGrimoire("Pottery");
    await testData(owner).task(grimoire, "Buy glaze");

    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId,
        text: "buy glaze",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: "“Buy glaze” is already in this passage.",
    });
  });

  test("a member is offered the shared grimoire and saves to it", async () => {
    const [{ owner, grimoire, passageId }, member] = await Promise.all([
      ownerWithGrimoire("Shared studio"),
      testUser(),
    ]);
    await addMember(owner, grimoire.id, member);
    await signIn(member);

    await expect(offeredGrimoires()).resolves.toMatchObject([
      { id: grimoire.id, sharing: { kind: "joined" } },
    ]);
    await expect(
      saveQuickAddAction({
        grimoireId: grimoire.id,
        passageId,
        text: "Buy glaze",
      }),
    ).resolves.toStrictEqual(savedWithHistory(grimoire.id, passageId, 1));
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([
      { text: "Buy glaze", taskNumber: 1, checkedOff: false },
    ]);
  });
});
