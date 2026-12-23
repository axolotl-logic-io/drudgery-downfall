import { describe, expect, test } from "vitest";
import { savePassageAction } from "@/actions/features/passages/passage-actions.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  readPassages,
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { formOf } from "../test-database/form-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { twoUsers } from "../test-database/two-users-test-kit.ts";

describe("passage settings", () => {
  test("a passage is made and changed with a valid name, and a stranger can't change it", async () => {
    const { her: owner, herData: data, other: stranger } = await twoUsers();
    const { id: grimoireId } = await data.grimoire("Workshop");
    const fields = {
      grimoireId,
      name: "Plans",
      type: "task",
    };

    const invalid = await savePassageAction(
      {},
      formOf({ ...fields, name: " " }),
    );

    expect(invalid.nameProblem).toBe(PASSAGES_COPY.nameProblem("missing"));

    const { type: draftType } = invalid.draft ?? {};

    expect(draftType).toBe("task");
    expect(
      (await readPassages(owner.id, grimoireId)).map(({ name }) => name),
    ).toStrictEqual(["Tasks", "Ideas"]);

    await expect(savePassageAction({}, formOf(fields))).resolves.toStrictEqual({
      saved: true,
    });

    const passages = await readPassages(owner.id, grimoireId);
    const added = passages.at(-1);
    requireTestCondition(added !== undefined, "The new passage was not listed");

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
      passageId: added.id,
    });

    await expect(savePassageAction({}, edit)).resolves.toStrictEqual({
      saved: true,
    });
    expect((await readPassages(owner.id, grimoireId)).at(-1)).toMatchObject({
      id: added.id,
      name: "Sketches",
      type: "tally",
    });

    await signIn(stranger);

    expect((await savePassageAction({}, edit)).error).toBe(
      PASSAGES_COPY.unavailable,
    );
    await expect(readPassages(stranger.id, grimoireId)).resolves.toStrictEqual(
      [],
    );
  });

  test("changing a passage's kind converts its tasks, and making it a tally takes back the experience of their check-offs", async () => {
    const owner = await testUser();
    const { id: grimoireId } = await testData(owner).grimoire("Garden");
    const { tasks, ideas } = await startingPassages(owner.id, grimoireId);
    await signIn(owner);
    function settings(passage: Passage, type: string): Record<string, string> {
      return {
        grimoireId,
        passageId: passage.id,
        name: passage.name,
        type,
      };
    }

    // Ideas becomes a tally passage, and a task added to it has no task number.
    await expect(
      savePassageAction({}, formOf(settings(ideas, "tally"))),
    ).resolves.toStrictEqual({ saved: true });
    await expect(
      changeTaskAction({
        grimoireId,
        passageId: ideas.id,
        change: { kind: "add", text: "Plant basil" },
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    const [added] = await readTasksNow(owner.id, grimoireId, ideas.id);
    requireTestCondition(added !== undefined, "The task was not saved");

    expect(added.taskNumber).toBeNull();

    const { id } = added;

    // Moving it to a task passage makes it a task.
    await expect(
      changeTaskAction({
        grimoireId,
        passageId: ideas.id,
        change: { kind: "move", id, destination: tasks.id },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      readTasksNow(owner.id, grimoireId, ideas.id),
    ).resolves.toStrictEqual([]);
    expect(
      (await readTasksNow(owner.id, grimoireId, tasks.id))[0],
    ).toMatchObject({
      id,
      taskNumber: 1,
      text: "Plant basil",
    });

    const beforeCheckOff = (await readExperience(owner.id)).experience;

    await expect(
      changeTaskAction({
        grimoireId,
        passageId: tasks.id,
        change: { kind: "check", id, checkedOff: true },
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    expect((await readExperience(owner.id)).experience).toBeGreaterThan(
      beforeCheckOff,
    );

    // Changing the passage's type converts its tasks and takes back the
    // check-off's experience.
    await expect(
      savePassageAction({}, formOf(settings(tasks, "tally"))),
    ).resolves.toStrictEqual({ saved: true });
    expect((await readExperience(owner.id)).experience).toBe(beforeCheckOff);
    expect(
      (await readTasksNow(owner.id, grimoireId, tasks.id))[0],
    ).toMatchObject({
      id,
      taskNumber: null,
      createdAt: added.createdAt,
      checkedOff: false,
      text: "Plant basil",
    });

    // Changing it back numbers its tasks again.
    await expect(
      savePassageAction({}, formOf(settings(tasks, "task"))),
    ).resolves.toStrictEqual({ saved: true });
    expect(
      (await readTasksNow(owner.id, grimoireId, tasks.id))[0],
    ).toMatchObject({
      id,
      taskNumber: 2,
      checkedOff: false,
    });
  });

  test("the owner can reorder, edit, move and remove tasks, and a stranger can't remove them", async () => {
    const { her: owner, herData: data, other: stranger } = await twoUsers();
    const grimoire = await data.grimoire("Workshop");
    const { id: grimoireId } = grimoire;
    const { tasks: source, ideas: destination } = await startingPassages(
      owner.id,
      grimoireId,
    );

    const second = await data.task(grimoire, "Second");
    const first = await data.task(grimoire, "First");

    const placement = {
      grimoireId,
      passageId: source.id,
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
        grimoireId,
        passageId: source.id,
        change: { kind: "edit", id: first.id, text: "First draft" },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    expect(
      (await readTasksNow(owner.id, grimoireId, source.id)).map(
        ({ text }) => text,
      ),
    ).toStrictEqual(["First draft", "Second"]);

    await expect(
      changeTaskAction({
        grimoireId,
        passageId: source.id,
        change: { kind: "move", id: first.id, destination: destination.id },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      readTasksNow(owner.id, grimoireId, destination.id),
    ).resolves.toMatchObject([
      {
        id: first.id,
        taskNumber: first.taskNumber,
        text: "First draft",
      },
    ]);

    const removal = {
      grimoireId,
      passageId: source.id,
      change: { kind: "remove", id: second.id },
    };
    await signIn(stranger);

    await expect(changeTaskAction(removal)).resolves.toMatchObject({
      kind: "problem",
    });
    await expect(
      readTasksNow(stranger.id, grimoireId, source.id),
    ).resolves.toStrictEqual([]);
    await expect(
      readTasksNow(owner.id, grimoireId, source.id),
    ).resolves.toMatchObject([{ id: second.id }]);

    await signIn(owner);

    await expect(changeTaskAction(removal)).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(
      readTasksNow(owner.id, grimoireId, source.id),
    ).resolves.toStrictEqual([]);
  });
});
