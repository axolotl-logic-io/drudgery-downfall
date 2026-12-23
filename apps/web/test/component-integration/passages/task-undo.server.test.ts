import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import {
  addInvitee,
  addRemovedMember,
  sharedGrimoire,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { taskChanges } from "./task-changes-test-kit.ts";

describe("task undo", () => {
  test("the returned Undo and Redo work once each", async () => {
    const { owner, grimoire, passageId } = await taskChanges();
    await signIn(owner);

    const added = await changeTaskAction({
      grimoireId: grimoire.id,
      passageId,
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
      readTasksNow(owner.id, grimoire.id, passageId),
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
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ text: "Buy flour" }]);
  });

  test("a recurring change is no longer accepted", async () => {
    const { owner, grimoire, passageId, change } = await taskChanges();
    const added = await change({ kind: "add", text: "Water the plants" });
    const task = added.passage?.tasks[0];
    requireTestCondition(task !== undefined, "Missing task");
    await signIn(owner);

    await expect(
      changeTaskAction({
        grimoireId: grimoire.id,
        passageId,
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
      const { owner, grimoire, passageId, change } = await taskChanges();
      await change({ kind: "add", text: "Water the plants" });
      const [row] = await getDb()
        .select()
        .from(tasks)
        .where(eq(tasks.passageId, passageId));
      await getDb()
        .update(passageChanges)
        .set({ inverse: { kind, before: row, after: row } })
        .where(eq(passageChanges.passageId, passageId));

      await expect(change({ kind: "undo", version: 1 })).resolves.toMatchObject(
        { kind: "unchanged" },
      );
      await expect(
        readTasksNow(owner.id, grimoire.id, passageId),
      ).resolves.toMatchObject([{ text: "Water the plants" }]);
    },
  );

  test("another person's check-off can be undone and redone, which keeps the text edited since", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const [pending, removed] = await Promise.all([testUser(), testUser()]);
    await addInvitee(owner, grimoire.id, pending);
    await addRemovedMember(owner, grimoire.id, removed);
    const { tasks: passage } = await startingPassages(owner.id, grimoire.id);
    const added = await writeAndReadPassage(owner.id, grimoire.id, passage.id, {
      kind: "add",
      text: "Buy flour",
    });
    const task = added.passage?.tasks[0];
    requireTestCondition(task !== undefined, "Missing task");
    const checked = await writeAndReadPassage(
      member.id,
      grimoire.id,
      passage.id,
      {
        kind: "check",
        id: task.id,
        checkedOff: true,
      },
    );
    const version = checked.passage?.version;
    requireTestCondition(version !== undefined, "Missing change version");
    const edit = { kind: "edit", id: task.id, text: "Buy rye flour" } as const;
    const editCadence = { ...edit, cadence: "weekly" } as const;

    expect(
      (
        await writeAndReadPassage(
          pending.id,
          grimoire.id,
          passage.id,
          editCadence,
        )
      ).kind,
    ).toBe("missing");
    expect(
      (
        await writeAndReadPassage(
          removed.id,
          grimoire.id,
          passage.id,
          editCadence,
        )
      ).kind,
    ).toBe("missing");

    await writeAndReadPassage(owner.id, grimoire.id, passage.id, edit);
    const undone = await writeAndReadPassage(
      owner.id,
      grimoire.id,
      passage.id,
      {
        kind: "undo",
        version,
      },
    );

    expect(undone.passage?.tasks).toMatchObject([
      { id: task.id, text: edit.text, checkedOff: false },
    ]);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(0);
    expect(
      (
        await writeAndReadPassage(owner.id, grimoire.id, passage.id, {
          kind: "undo",
          version,
        })
      ).kind,
    ).toBe("unchanged");

    const redoVersion = undone.passage?.version;
    requireTestCondition(redoVersion !== undefined, "Missing redo version");
    const redone = await writeAndReadPassage(
      owner.id,
      grimoire.id,
      passage.id,
      {
        kind: "redo",
        version: redoVersion,
      },
    );

    expect(redone.passage?.tasks).toMatchObject([
      { id: task.id, text: edit.text, checkedOff: true },
    ]);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(1);
    expect((await readExperience(owner.id)).counts["checking-off"]).toBe(0);

    const undoVersion = redone.passage?.version;
    requireTestCondition(undoVersion !== undefined, "Missing undo version");
    const undoneAgain = await writeAndReadPassage(
      owner.id,
      grimoire.id,
      passage.id,
      {
        kind: "undo",
        version: undoVersion,
      },
    );

    expect(undoneAgain.passage?.tasks).toMatchObject([
      { id: task.id, checkedOff: false },
    ]);
  });

  test("undoing a change keeps the changes made since", async () => {
    const { owner, grimoire, passageId, change } = await taskChanges();
    await change({ kind: "add", text: "Mix" });
    await change({ kind: "add", text: "Proof" });
    await change({ kind: "add", text: "Bake" });
    const [mix, proof, bake] = await readTasksNow(
      owner.id,
      grimoire.id,
      passageId,
    );
    requireTestCondition(
      mix !== undefined && proof !== undefined && bake !== undefined,
      "Missing tasks",
    );

    const removed = (await change({ kind: "remove", id: proof.id })).passage
      ?.version;
    const edited = (await change({ kind: "edit", id: mix.id, text: "Knead" }))
      .passage?.version;
    requireTestCondition(
      removed !== undefined && edited !== undefined,
      "Missing change version",
    );
    await change({ kind: "remove", id: bake.id });
    await change({ kind: "remove", id: mix.id });

    // Proof's old neighbour, Bake, is gone, so Proof goes back at the end.
    const restored = await change({ kind: "undo", version: removed });

    expect(restored.passage?.tasks).toMatchObject([
      { id: proof.id, text: "Proof", taskNumber: proof.taskNumber },
    ]);
    // Mix was removed after its edit, so undoing the edit leaves it removed.
    expect((await change({ kind: "undo", version: edited })).kind).toBe(
      "unchanged",
    );
  });

  test("undoing a cadence edit preserves a newer task text through redo", async () => {
    const { owner, grimoire, change } = await taskChanges();
    const task = await testData(owner).task(grimoire, "Mix");
    const edited = await change({
      kind: "edit",
      id: task.id,
      text: "Mix dough",
      cadence: "weekly",
    });
    requireTestCondition(edited.kind === "saved", "Missing edit");

    const renamed = await change({
      kind: "edit",
      id: task.id,
      text: "Mix rye dough",
    });

    expect(renamed.passage?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: true, cadence: "weekly" },
    ]);

    const undone = await change({
      kind: "undo",
      version: edited.version,
    });
    requireTestCondition(undone.kind === "saved", "Missing Undo");

    expect(undone.passage?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: false },
    ]);

    const redone = await change({
      kind: "redo",
      version: undone.version,
    });

    expect(redone.passage?.tasks).toMatchObject([
      { text: "Mix rye dough", recurring: true, cadence: "weekly" },
    ]);
  });

  test("redo restores an added task and expires after a later passage change", async () => {
    const { owner, grimoire, passageId, change } = await taskChanges();

    const added = await change({ kind: "add", text: "Mix" });
    requireTestCondition(added.passage !== undefined, "Missing added task");
    const undone = await change({
      kind: "undo",
      version: added.passage.version,
    });
    requireTestCondition(undone.passage !== undefined, "Missing undone change");
    const redone = await change({
      kind: "redo",
      version: undone.passage.version,
    });
    requireTestCondition(redone.passage !== undefined, "Missing redone change");

    expect(redone.passage.tasks).toStrictEqual(added.passage.tasks);
    expect((await readExperience(owner.id)).counts.adding).toBe(1);

    const undoneAgain = await change({
      kind: "undo",
      version: redone.passage.version,
    });
    requireTestCondition(
      undoneAgain.passage !== undefined,
      "Missing second Undo",
    );
    await change({ kind: "add", text: "Bake" });

    expect(
      (await change({ kind: "redo", version: undoneAgain.passage.version }))
        .kind,
    ).toBe("unchanged");
    await expect(
      readTasksNow(owner.id, grimoire.id, passageId),
    ).resolves.toMatchObject([{ text: "Bake" }]);
  });
});
