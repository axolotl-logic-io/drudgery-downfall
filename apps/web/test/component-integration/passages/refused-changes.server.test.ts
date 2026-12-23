import { describe, expect, test } from "vitest";
import { TASK_ID, type TaskChange } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

describe("use_case_change_tasks", () => {
  test("a refused change refreshes the page unless only its text was wrong", async () => {
    const owner = await testUser();
    const quest = await testData(owner).quest();
    const task = await testData(owner).task(quest, "Buy flour");
    const { tasks } = await startingPassages(owner.id, quest.id);
    const listId = tasks.id;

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
