import { describe, expect, test } from "vitest";
import { changeQuestStatusAction } from "@/actions/quests/quest-actions.ts";
import { changeQuestStatus, getQuest } from "@/quests/store.ts";
import { QUEST_STATUS_COPY } from "@/ui/copy/quest-status.ts";
import {
  addInvitee,
  addMember,
  addRemovedMember,
} from "../../../support/quests/quest-members-test-kit.ts";
import { testData } from "../../../support/test-database/data-test-kit.ts";
import { testUser } from "../../../support/test-database/user-test-kit.ts";
import { writeExpiresRead } from "../../test-database/read-cache-test-kit.ts";
import { signIn } from "../../test-database/session-test-kit.ts";

describe("quest status changes", () => {
  describe("use_case_delete_quest", () => {
    test("a member can delete a quest and the owner's reads update", async () => {
      expect.hasAssertions();

      const [owner, member] = await Promise.all([testUser(), testUser()]);
      const quest = await testData(owner).quest();
      const deletion = { questId: quest.id, status: "deleted" };
      await addMember(owner, quest.id, member);
      await signIn(member);

      await expect(
        writeExpiresRead(
          () => getQuest(owner.id, quest.id),
          async (): Promise<void> => {
            await expect(
              changeQuestStatusAction(deletion),
            ).resolves.toBeUndefined();
          },
        ),
      ).resolves.toBe(true);
      await expect(getQuest(owner.id, quest.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(getQuest(member.id, quest.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(changeQuestStatusAction(deletion)).resolves.toBeUndefined();
    });
  });

  describe("use_case_restore_quest", () => {
    test("restoring makes the same quest active again", async () => {
      const owner = await testUser();
      const quest = await testData(owner).quest();
      await changeQuestStatus(owner.id, quest.id, "deleted");
      await signIn(owner);

      await expect(
        changeQuestStatusAction({ questId: quest.id, status: "active" }),
      ).resolves.toBeUndefined();
      await expect(getQuest(owner.id, quest.id)).resolves.toMatchObject({
        id: quest.id,
        status: "active",
      });
    });
  });

  test.each([
    ["pending invitee", addInvitee],
    ["removed member", addRemovedMember],
    ["stranger", (): Promise<void> => Promise.resolve()],
  ] as const)(
    "a %s cannot delete or restore another user's quest",
    async (_role, join) => {
      const [owner, outsider] = await Promise.all([testUser(), testUser()]);
      const quest = await testData(owner).quest();
      await join(owner, quest.id, outsider);
      await signIn(outsider);

      await expect(
        changeQuestStatusAction({ questId: quest.id, status: "deleted" }),
      ).resolves.toBe(QUEST_STATUS_COPY.failed);
      await expect(getQuest(owner.id, quest.id)).resolves.toMatchObject({
        status: "active",
      });

      await changeQuestStatus(owner.id, quest.id, "deleted");

      await expect(
        changeQuestStatusAction({ questId: quest.id, status: "active" }),
      ).resolves.toBe(QUEST_STATUS_COPY.failed);
      await expect(getQuest(owner.id, quest.id)).resolves.toMatchObject({
        status: "deleted",
      });
    },
  );
});
