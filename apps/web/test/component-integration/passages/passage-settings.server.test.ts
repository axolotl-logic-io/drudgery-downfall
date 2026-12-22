import { describe, expect, test } from "vitest";
import { savePassageAction } from "@/actions/passages/passage-actions.ts";
import { changeTaskAction } from "@/actions/passages/task-actions.ts";
import type { Passage } from "@/domain/passages/passage.ts";
import { readExperience } from "@/server/db/features/experience/experience-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { formOf } from "../test-database/form-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

describe("list settings", () => {
  test("use_case_set_up_passage", async () => {
    const { her: owner, herData: data, other: stranger } = await twoUsers();
    const { id: questId } = await data.quest("Workshop");
    const fields = {
      questId,
      name: "Plans",
      type: "task",
    };

    const invalid = await savePassageAction(
      {},
      formOf({ ...fields, name: " " }),
    );

    expect(invalid.error).toContain("name");

    const { type: draftType } = invalid.draft ?? {};

    expect(draftType).toBe("task");
    expect(
      (await readPassages(owner.id, questId)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas"]);

    await expect(savePassageAction({}, formOf(fields))).resolves.toStrictEqual({
      saved: true,
    });

    const passages = await readPassages(owner.id, questId);
    const added = passages.at(-1);
    requireTestCondition(added !== undefined, "The new list was not listed");

    expect(passages.map(({ name }) => name)).toStrictEqual([
      "Tasks",
      "Ideas",
      "Plans",
    ]);
    expect(added).toMatchObject({ type: "task" });

    const edit = formOf({
      ...fields,
      name: "  Sketches  ",
      type: "tally",
      listId: added.id,
    });

    await expect(savePassageAction({}, edit)).resolves.toStrictEqual({
      saved: true,
    });
    expect((await readPassages(owner.id, questId)).at(-1)).toMatchObject({
      id: added.id,
      name: "Sketches",
      type: "tally",
    });

    await signIn(stranger);

    expect((await savePassageAction({}, edit)).error).toBe(
      "This passage is unavailable.",
    );
    await expect(readPassages(stranger.id, questId)).resolves.toStrictEqual([]);
  });

  test("use_case_passage_kinds", async () => {
    const owner = await testUser();
    const { id: questId } = await testData(owner).quest("Garden");
    const [tasks, ideas] = await readPassages(owner.id, questId);
    requireTestCondition(
      tasks !== undefined && ideas !== undefined,
      "The starting lists were not saved",
    );
    await signIn(owner);
    function settings(list: Passage, type: string): Record<string, string> {
      return {
        questId,
        listId: list.id,
        name: list.name,
        type,
      };
    }

    // Ideas becomes a tally list, and an item added to it has no task
    // number.
    await expect(
      savePassageAction({}, formOf(settings(ideas, "tally"))),
    ).resolves.toStrictEqual({ saved: true });
    await expect(
      changeTaskAction({
        questId,
        listId: ideas.id,
        change: { kind: "add", text: "Plant basil" },
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    const [added] = await readTasksNow(owner.id, questId, ideas.id);
    requireTestCondition(added !== undefined, "The list item was not saved");

    expect(added.taskNumber).toBeNull();

    const { id } = added;

    // Moving it to a task list makes it a task.
    await expect(
      changeTaskAction({
        questId,
        listId: ideas.id,
        change: { kind: "move", id, destination: tasks.id },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      readTasksNow(owner.id, questId, ideas.id),
    ).resolves.toStrictEqual([]);
    expect((await readTasksNow(owner.id, questId, tasks.id))[0]).toMatchObject({
      id,
      taskNumber: 1,
      text: "Plant basil",
    });

    const beforeCheckOff = (await readExperience(owner.id)).experience;

    await expect(
      changeTaskAction({
        questId,
        listId: tasks.id,
        change: { kind: "check", id, checkedOff: true },
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    expect((await readExperience(owner.id)).experience).toBeGreaterThan(
      beforeCheckOff,
    );

    // Changing the list's type converts its items and takes back the
    // check-off's experience.
    await expect(
      savePassageAction({}, formOf(settings(tasks, "tally"))),
    ).resolves.toStrictEqual({ saved: true });
    expect((await readExperience(owner.id)).experience).toBe(beforeCheckOff);
    expect((await readTasksNow(owner.id, questId, tasks.id))[0]).toMatchObject({
      id,
      taskNumber: null,
      createdAt: added.createdAt,
      checkedOff: false,
      text: "Plant basil",
    });

    // Changing it back numbers its items again.
    await expect(
      savePassageAction({}, formOf(settings(tasks, "task"))),
    ).resolves.toStrictEqual({ saved: true });
    expect((await readTasksNow(owner.id, questId, tasks.id))[0]).toMatchObject({
      id,
      taskNumber: 2,
      checkedOff: false,
    });
  });

  test("use_case_grimoire_passages", async () => {
    const { her: owner, herData: data, other: stranger } = await twoUsers();
    const quest = await data.quest("Workshop");
    const { id: questId } = quest;
    const [source, destination] = await readPassages(owner.id, questId);
    requireTestCondition(
      source !== undefined && destination !== undefined,
      "The starting lists were not saved",
    );

    const second = await data.task(quest, "Second");
    const first = await data.task(quest, "First");

    const placement = {
      questId,
      listId: source.id,
      change: { kind: "place", id: first.id, before: second.id },
    };

    await expect(changeTaskAction(placement)).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(changeTaskAction(placement)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(
      changeTaskAction({
        questId,
        listId: source.id,
        change: { kind: "edit", id: first.id, text: "First draft" },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    expect(
      (await readTasksNow(owner.id, questId, source.id)).map(
        ({ text }) => text,
      ),
    ).toStrictEqual(["First draft", "Second"]);

    await expect(
      changeTaskAction({
        questId,
        listId: source.id,
        change: { kind: "move", id: first.id, destination: destination.id },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      readTasksNow(owner.id, questId, destination.id),
    ).resolves.toMatchObject([
      {
        id: first.id,
        taskNumber: first.taskNumber,
        text: "First draft",
      },
    ]);

    const removal = {
      questId,
      listId: source.id,
      change: { kind: "remove", id: second.id },
    };
    await signIn(stranger);

    await expect(changeTaskAction(removal)).resolves.toMatchObject({
      kind: "problem",
    });
    await expect(
      readTasksNow(stranger.id, questId, source.id),
    ).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(owner.id, questId, source.id),
    ).resolves.toMatchObject([{ id: second.id }]);

    await signIn(owner);

    await expect(changeTaskAction(removal)).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(
      readTasksNow(owner.id, questId, source.id),
    ).resolves.toStrictEqual([]);
  });
});
