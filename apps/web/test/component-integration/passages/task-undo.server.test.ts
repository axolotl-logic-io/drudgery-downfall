import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { changeTaskAction } from "@/actions/passages/task-actions.ts";
import { PASSAGES_COPY } from "@/copy/passages.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { passageChanges } from "@/server/db/tables/passage-changes.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import {
  addInvitee,
  addMember,
  addRemovedMember,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { taskChanges } from "./task-changes-test-kit.ts";

describe("task undo", () => {
  test("the returned Undo and Redo work once each", async () => {
    const { owner, quest, listId } = await taskChanges();
    await signIn(owner);

    const added = await changeTaskAction({
      questId: quest.id,
      listId,
      change: { kind: "add", text: "Buy flour" },
    });
    requireTestCondition(
      added.kind === "saved" && added.historyRequest?.change.kind === "undo",
      "The add offered no Undo",
    );
    const undone = await changeTaskAction(added.historyRequest);
    requireTestCondition(
      undone.kind === "saved" && undone.historyRequest?.change.kind === "redo",
      "The Undo offered no Redo",
    );

    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toStrictEqual([]);
    await expect(changeTaskAction(added.historyRequest)).resolves.toMatchObject(
      { kind: "problem" },
    );
    await expect(
      changeTaskAction(undone.historyRequest),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(
      changeTaskAction(undone.historyRequest),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toMatchObject([{ text: "Buy flour" }]);
  });

  test("a recurring change is no longer accepted", async () => {
    const { owner, quest, listId, change } = await taskChanges();
    const added = await change({ kind: "add", text: "Water the plants" });
    const task = added.list?.tasks[0];
    requireTestCondition(task !== undefined, "Missing task");
    await signIn(owner);

    await expect(
      changeTaskAction({
        questId: quest.id,
        listId,
        change: { kind: "recurring", id: task.id, cadence: "weekly" },
      }),
    ).resolves.toMatchObject({
      kind: "problem",
      text: PASSAGES_COPY.invalidChange,
    });
  });

  // Changes saved before these kinds lost their Undo still have one stored.
  test.each(["recurring", "move", "place"])(
    "a stored %s change can no longer be undone",
    async (kind) => {
      const { owner, quest, listId, change } = await taskChanges();
      await change({ kind: "add", text: "Water the plants" });
      const [row] = await getDb()
        .select()
        .from(tasks)
        .where(eq(tasks.listId, listId));
      await getDb()
        .update(passageChanges)
        .set({ inverse: { kind, before: row, after: row } })
        .where(eq(passageChanges.listId, listId));

      await expect(change({ kind: "undo", version: 1 })).resolves.toMatchObject(
        { result: "unchanged" },
      );
      await expect(
        readTasksNow(owner.id, quest.id, listId),
      ).resolves.toMatchObject([{ text: "Water the plants" }]);
    },
  );

  test("use_case_change_tasks", async () => {
    const [owner, member, pending, removed] = await Promise.all([
      testUser(),
      testUser(),
      testUser(),
      testUser(),
    ]);
    const quest = await testData(owner).quest();
    await addInvitee(owner, quest.id, pending);
    await addMember(owner, quest.id, member);
    await addRemovedMember(owner, quest.id, removed);
    const [list] = await readPassages(owner.id, quest.id);
    requireTestCondition(list !== undefined, "Missing list");
    const added = await writeAndReadPassage(owner.id, quest.id, list.id, {
      kind: "add",
      text: "Buy flour",
    });
    const task = added.list?.tasks[0];
    requireTestCondition(task !== undefined, "Missing task");
    const checked = await writeAndReadPassage(member.id, quest.id, list.id, {
      kind: "check",
      id: task.id,
      checkedOff: true,
    });
    const version = checked.list?.version;
    requireTestCondition(version !== undefined, "Missing change version");
    const edit = { kind: "edit", id: task.id, text: "Buy rye flour" } as const;
    const editCadence = { ...edit, cadence: "weekly" } as const;

    expect(
      (await writeAndReadPassage(pending.id, quest.id, list.id, editCadence))
        .result,
    ).toBe("missing");
    expect(
      (await writeAndReadPassage(removed.id, quest.id, list.id, editCadence))
        .result,
    ).toBe("missing");

    await writeAndReadPassage(owner.id, quest.id, list.id, edit);
    const undone = await writeAndReadPassage(owner.id, quest.id, list.id, {
      kind: "undo",
      version,
    });

    expect(undone.list?.tasks).toMatchObject([
      { id: task.id, text: edit.text, checkedOff: false },
    ]);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(0);
    expect(
      (
        await writeAndReadPassage(owner.id, quest.id, list.id, {
          kind: "undo",
          version,
        })
      ).result,
    ).toBe("unchanged");

    const redoVersion = undone.list?.version;
    requireTestCondition(redoVersion !== undefined, "Missing redo version");
    const redone = await writeAndReadPassage(owner.id, quest.id, list.id, {
      kind: "redo",
      version: redoVersion,
    });

    expect(redone.list?.tasks).toMatchObject([
      { id: task.id, text: edit.text, checkedOff: true },
    ]);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(1);
    expect((await readExperience(owner.id)).counts["checking-off"]).toBe(0);

    const undoVersion = redone.list?.version;
    requireTestCondition(undoVersion !== undefined, "Missing undo version");
    const undoneAgain = await writeAndReadPassage(owner.id, quest.id, list.id, {
      kind: "undo",
      version: undoVersion,
    });

    expect(undoneAgain.list?.tasks).toMatchObject([
      { id: task.id, checkedOff: false },
    ]);
  });

  test("use_case_change_tasks: Undo keeps the changes made since", async () => {
    const { owner, quest, listId, change } = await taskChanges();
    await change({ kind: "add", text: "Mix" });
    await change({ kind: "add", text: "Proof" });
    await change({ kind: "add", text: "Bake" });
    const [mix, proof, bake] = await readTasksNow(owner.id, quest.id, listId);
    requireTestCondition(
      mix !== undefined && proof !== undefined && bake !== undefined,
      "Missing tasks",
    );

    const removed = (await change({ kind: "remove", id: proof.id })).list
      ?.version;
    const edited = (await change({ kind: "edit", id: mix.id, text: "Knead" }))
      .list?.version;
    requireTestCondition(
      removed !== undefined && edited !== undefined,
      "Missing change version",
    );
    await change({ kind: "remove", id: bake.id });
    await change({ kind: "remove", id: mix.id });

    // Proof's old neighbour, Bake, is gone, so Proof goes back at the end.
    const restored = await change({ kind: "undo", version: removed });

    expect(restored.list?.tasks).toMatchObject([
      { id: proof.id, text: "Proof", taskNumber: proof.taskNumber },
    ]);
    // Mix was removed after its edit, so undoing the edit leaves it removed.
    expect((await change({ kind: "undo", version: edited })).result).toBe(
      "unchanged",
    );
  });

  test("undoing a cadence edit preserves a newer task text through redo", async () => {
    const { owner, quest, change } = await taskChanges();
    const task = await testData(owner).task(quest, "Mix");
    const edited = await change({
      kind: "edit",
      id: task.id,
      text: "Mix dough",
      cadence: "weekly",
    });
    requireTestCondition(edited.result === "saved", "Missing edit");

    const renamed = await change({
      kind: "edit",
      id: task.id,
      text: "Mix rye dough",
    });

    expect(renamed.list?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: true, cadence: "weekly" },
    ]);

    const undone = await change({
      kind: "undo",
      version: edited.version,
    });
    requireTestCondition(undone.result === "saved", "Missing Undo");

    expect(undone.list?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: false },
    ]);

    const redone = await change({
      kind: "redo",
      version: undone.version,
    });

    expect(redone.list?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: true, cadence: "weekly" },
    ]);
  });

  test("redo restores an added task and expires after a later list change", async () => {
    const { owner, quest, listId, change } = await taskChanges();

    const added = await change({ kind: "add", text: "Mix" });
    requireTestCondition(added.list !== undefined, "Missing added task");
    const undone = await change({ kind: "undo", version: added.list.version });
    requireTestCondition(undone.list !== undefined, "Missing undone change");
    const redone = await change({ kind: "redo", version: undone.list.version });
    requireTestCondition(redone.list !== undefined, "Missing redone change");

    expect(redone.list.tasks).toStrictEqual(added.list.tasks);
    expect((await readExperience(owner.id)).counts.adding).toBe(1);

    const undoneAgain = await change({
      kind: "undo",
      version: redone.list.version,
    });
    requireTestCondition(undoneAgain.list !== undefined, "Missing second Undo");
    await change({ kind: "add", text: "Bake" });

    expect(
      (await change({ kind: "redo", version: undoneAgain.list.version }))
        .result,
    ).toBe("unchanged");
    await expect(
      readTasksNow(owner.id, quest.id, listId),
    ).resolves.toMatchObject([{ text: "Bake" }]);
  });
});
