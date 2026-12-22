import { describe, expect, test } from "vitest";
import { TASK_ID, type TaskChange } from "@/domain/passages/task.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { readTasksNow } from "@/server/db/features/passages/task-reads.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

describe("use_case_change_tasks", () => {
  test("a refused change refreshes the page unless only its text was wrong", async () => {
    const owner = await testUser();
    const quest = await testData(owner).quest();
    const task = await testData(owner).task(quest, "Buy flour");
    const [list] = await readPassages(owner.id, quest.id);
    requireTestCondition(list !== undefined, "The quest has a list");
    const listId = list.id;

    function doesRefusalExpireRead(
      change: TaskChange,
      result: "invalid-text" | "missing" | "unchanged",
    ): Promise<boolean> {
      return doesWriteExpireRead(
        () => readTasksNow(owner.id, quest.id, listId),
        async () => {
          await expect(
            writePassageContents(owner.id, quest.id, listId, change),
          ).resolves.toStrictEqual({ result });
        },
      );
    }

    await expect(
      doesRefusalExpireRead(
        { kind: "edit", id: task.id, text: "" },
        "invalid-text",
      ),
    ).resolves.toBe(false);
    await expect(
      doesRefusalExpireRead(
        { kind: "check", id: task.id, checkedOff: false },
        "unchanged",
      ),
    ).resolves.toBe(true);
    await expect(
      doesRefusalExpireRead(
        { kind: "add", text: " BUY flour", cadence: "daily" },
        "unchanged",
      ),
    ).resolves.toBe(true);
    await expect(
      doesRefusalExpireRead(
        { kind: "remove", id: TASK_ID.parse(crypto.randomUUID()) },
        "missing",
      ),
    ).resolves.toBe(true);
  });
});
