import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { users } from "@/server/shared/db/tables/users.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  testData,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";
import { readExperience } from "../../support/test-database/experience-test-kit.ts";
import {
  lockAccount,
  writeWhileHeld,
} from "../../support/test-database/lock-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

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
      const owner = await testUser();
      const member = await testUser();
      const quest = await testData(owner).quest();
      await addMember(owner, quest.id, member);
      const [list] = await readPassages(owner.id, quest.id);
      requireTestCondition(list !== undefined, "Missing list");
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
