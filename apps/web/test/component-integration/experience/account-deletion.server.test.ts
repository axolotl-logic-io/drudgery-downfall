import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { users } from "@/server/shared/db/tables/users.ts";
import { sharedQuest } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { writeAndReadPassage } from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  lockAccount,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { startingPassages } from "../../support/test-database/page-reads-test-kit.ts";

describe("account deletion", () => {
  test.each([
    { role: "owner", undoRole: "member", expected: { result: "missing" } },
    {
      role: "member",
      undoRole: "owner",
      expected: {
        result: "saved",
        list: { tasks: [{ checkedOff: true }] },
      },
    },
  ] as const)(
    "undo can race with deleting the $role who earned the check-off",
    async ({ role, undoRole, expected }) => {
      const { owner, member, quest } = await sharedQuest();
      const { tasks: list } = await startingPassages(owner.id, quest.id);
      const added = await writeAndReadPassage(owner.id, quest.id, list.id, {
        kind: "add",
        text: "Mix the glaze",
      });
      const task = added.list?.tasks[0];
      requireTestCondition(task !== undefined, "Missing task");
      const grimoireActors = { owner, member };
      const { [role]: earner, [undoRole]: undoer } = grimoireActors;
      await writeAndReadPassage(earner.id, quest.id, list.id, {
        kind: "check",
        id: task.id,
        checkedOff: true,
      });
      const unchecked = await writeAndReadPassage(
        undoer.id,
        quest.id,
        list.id,
        {
          kind: "check",
          id: task.id,
          checkedOff: false,
        },
      );
      const version = unchecked.list?.version;
      requireTestCondition(version !== undefined, "Missing version to undo");

      await expect(
        writeWhileHeld(
          async (tx, startWrites) => {
            await lockAccount(tx, earner.id);
            await startWrites();
            await tx.delete(users).where(eq(users.id, earner.id));
          },
          () =>
            writeAndReadPassage(undoer.id, quest.id, list.id, {
              kind: "undo",
              version,
            }),
        ),
      ).resolves.toMatchObject([{ status: "fulfilled", value: expected }]);
      expect((await readExperience(earner.id)).experience).toBe(0);
      expect((await readExperience(undoer.id)).counts["checking-off"]).toBe(0);
    },
  );
});
