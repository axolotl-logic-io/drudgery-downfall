import { describe, expect, test } from "vitest";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { signIn } from "../../shared/session-test-kit.ts";
import { taskChanges } from "./task-changes-test-kit.ts";

describe("the changes sent from a passage", () => {
  test("reorder, edit, move and remove a task", async () => {
    const owner = await testUser();
    const data = testData(owner);
    await signIn(owner);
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

    await expect(changeTaskAction(removal)).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(
      readTasksNow(owner.id, grimoireId, source.id),
    ).resolves.toStrictEqual([]);
  });

  test("offer an Undo and then a Redo, which work once each", async () => {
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

  test("no longer include a change to recurring", async () => {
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
});
