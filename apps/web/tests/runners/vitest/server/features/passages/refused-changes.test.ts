import { describe, expect, test } from "vitest";
import type { TaskChange } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";
import { sampleTaskId } from "../../../shared/id-test-kit.ts";
import { doesWriteExpireRead } from "../../shared/read-cache-test-kit.ts";

describe("refused changes to tasks", () => {
  test("a refused change refreshes the page unless only its text was wrong", async () => {
    const owner = await testUser();
    const grimoire = await testData(owner).grimoire();
    const task = await testData(owner).task(grimoire, "Buy flour");
    const { tasks } = await startingPassages(owner.id, grimoire.id);
    const passageId = tasks.id;

    function doesRefusalExpireRead(
      change: TaskChange,
      kind: "invalid-text" | "missing" | "unchanged",
    ): Promise<boolean> {
      return doesWriteExpireRead(
        () => readTasksNow(owner.id, grimoire.id, passageId),
        async () => {
          await expect(
            writePassageContents(owner.id, grimoire.id, passageId, change),
          ).resolves.toStrictEqual({ kind });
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
      doesRefusalExpireRead({ kind: "remove", id: sampleTaskId() }, "missing"),
    ).resolves.toBe(true);
  });
});
