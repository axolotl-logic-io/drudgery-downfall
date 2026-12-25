import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readExperience } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  inTurn,
  lockGrimoire,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import type { NamedPassageSettings } from "@/domain/features/passages/passage.ts";
import { savePassage } from "@/server/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { checkedNumbers, tasksOf } from "./relocation-test-kit.ts";
import { twoGrimoires } from "./two-grimoires-test-kit.ts";

describe("a passage that changes kind", () => {
  test("keeps its place, pin and older check-offs, and ends the Undo of its earlier changes", async () => {
    const { owner, origin, tasks: passage, task } = await twoGrimoires("daily");
    const now = new Date();
    await checkOffAt(
      owner,
      origin,
      { id: task.id, number: 1 },
      { at: new Date(now.getTime() - MS_PER_DAY), timeZone: "UTC" },
      { at: now, timeZone: "UTC" },
    );

    async function checkOffCount(): Promise<number> {
      return (await readExperience(owner.id)).counts["checking-off"];
    }

    await expect(checkOffCount()).resolves.toBe(2);

    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "tally" },
      { passageId: passage.id },
    );

    const [row] = await getDb()
      .select()
      .from(passages)
      .where(eq(passages.id, passage.id));

    expect(row).toMatchObject({
      name: "Practice",
      type: "tally",
      position: 0,
      pinnedPosition: 0,
    });
    await expect(checkedNumbers(origin)).resolves.toStrictEqual(["1"]);
    await expect(checkOffCount()).resolves.toBe(1);
    await expect(tasksOf(passage)).resolves.toMatchObject([
      {
        id: task.id,
        text: task.text,
        createdAt: task.createdAt,
        taskNumber: null,
        checkedOff: false,
        recurringSince: null,
      },
    ]);
    await expect(
      writePassageContents(owner.id, origin.id, passage.id, {
        kind: "undo",
        version: 1,
      }),
    ).resolves.toStrictEqual({ kind: "unchanged" });

    // Its tasks take new numbers when it becomes a Tasks passage again.
    await savePassage(
      owner.id,
      origin.id,
      { name: "Practice", type: "task" },
      { passageId: passage.id },
    );

    await expect(tasksOf(passage)).resolves.toMatchObject([
      { id: task.id, taskNumber: 2, recurring: false, movedAt: null },
    ]);
  });

  test("makes a tally of a task added just before", async () => {
    const { owner, origin, tasks, task } = await twoGrimoires();
    const settings: NamedPassageSettings = { name: "Counts", type: "tally" };

    await expect(
      inTurn(
        (tx) => lockGrimoire(tx, origin.id),
        () =>
          writePassageContents(owner.id, origin.id, tasks.id, {
            kind: "add",
            text: "Run",
          }),
        () =>
          savePassage(owner.id, origin.id, settings, { passageId: tasks.id }),
      ),
    ).resolves.toMatchObject([
      { value: { kind: "saved" } },
      { value: { kind: "saved", passage: settings } },
    ]);

    await expect(tasksOf(tasks)).resolves.toMatchObject([
      { id: task.id, taskNumber: null },
      { text: "Run", taskNumber: null },
    ]);
  });

  test("can't be an essay or a Zotero List, or become one", async () => {
    const { owner, origin, tasks: passage } = await twoGrimoires();
    const essay = await savedPassage(owner.id, origin.id, {
      name: "Draft",
      type: "essay",
    });

    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: "Draft", type: "task" },
        { passageId: essay.id },
      ),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: passage.name, type: "essay" },
        { passageId: passage.id },
      ),
    ).resolves.toStrictEqual({ kind: "missing" });
    // A name that is taken is the problem to show first.
    await expect(
      savePassage(
        owner.id,
        origin.id,
        { name: passage.name, type: "task" },
        { passageId: essay.id },
      ),
    ).resolves.toMatchObject({ kind: "name-taken" });
  });
});
