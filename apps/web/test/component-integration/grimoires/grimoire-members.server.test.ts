// Multi-user quests against the test database: how they are listed, what
// accepted members may do, and removing or leaving.

import { describe, expect, test } from "vitest";
import { changeGrimoireStatusAction } from "@/actions/grimoires/grimoire-actions.ts";
import {
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/grimoires/membership-actions.ts";
import { renameGrimoireAction } from "@/actions/grimoires/rename-grimoire-action.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import { saveUserName } from "@/server/db/features/accounts/users-writes.ts";
import { readGrimoireEntries } from "@/server/db/features/grimoires/grimoire-index-reads.ts";
import { getGrimoire } from "@/server/db/features/grimoires/grimoire-reads.ts";
import { listPendingGrimoires } from "@/server/db/features/grimoires/membership-reads.ts";
import { removeFromGrimoire } from "@/server/db/features/grimoires/membership-writes.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { listGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import {
  accountOf,
  addMember,
  ownerWithTwoGrimoires,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import {
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { formOf } from "../test-database/form-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { isGrimoirePageNotFound } from "./missing-grimoire-test-kit.tsx";

// How the quest with the id is shared, in a list of quests.
function sharingOf(quests: readonly Grimoire[], id: string): unknown {
  return quests.find((quest) => quest.id === id)?.sharing;
}

describe("use_case_remove_grimoire_member", () => {
  test("a removed member's quest page can't be found", async () => {
    const [{ owner, first }, member] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await addMember(owner, first.id, member);
    await removeFromGrimoire(owner.id, {
      questId: first.id,
      person: member.id,
    });
    await signIn(member);

    await expect(getGrimoire(member.id, first.id)).resolves.toBeUndefined();

    await expect(isGrimoirePageNotFound(first.id)).resolves.toBe(true);
  });
});

describe("how a quest is shared, wherever quests are listed", () => {
  test("the owner's quest with members is shared, a member sees its owner, and private quests stay unmarked", async () => {
    const [{ owner, first, second }, member] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
    ]);
    await saveUserName(owner.id, "Rowan Owner");
    await addMember(owner, first.id, member);
    const own = await testData(member).quest();

    const [list] = await readPassages(member.id, first.id);
    requireTestCondition(
      list !== undefined,
      "The member cannot see the quest's starting lists",
    );

    await expect(
      writePassageContents(member.id, first.id, list.id, {
        kind: "add",
        text: "Sketch the shared quest",
      }),
    ).resolves.toMatchObject({ result: "saved" });

    const [ownerGrimoires, memberGrimoires, [newest]] = await Promise.all([
      listGrimoires(owner.id),
      listGrimoires(member.id),
      readGrimoireEntries(member.id),
    ]);

    expect(sharingOf(ownerGrimoires, first.id)).toStrictEqual({
      kind: "shared",
    });
    expect(sharingOf(ownerGrimoires, second.id)).toStrictEqual({
      kind: "private",
    });
    expect(sharingOf(memberGrimoires, first.id)).toStrictEqual({
      kind: "joined",
      owner: "Rowan Owner",
    });
    expect(sharingOf(memberGrimoires, own.id)).toStrictEqual({
      kind: "private",
    });
    expect(newest?.quest).toMatchObject({
      id: first.id,
      sharing: { kind: "joined", owner: "Rowan Owner" },
    });
  });
});

describe("quest members", () => {
  test("use_case_grimoire_member_powers", async () => {
    const [{ owner, first }, member, other] = await Promise.all([
      ownerWithTwoGrimoires(),
      testUser(),
      testUser(),
    ]);
    await addMember(owner, first.id, member);
    await addMember(owner, first.id, other);
    const name = "Shared work";
    const email = testAddress();
    await signIn(member);

    await expect(
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ questId: first.id, name }),
      ),
    ).resolves.toMatchObject({ kind: "saved", name });
    await expect(
      changeGrimoireStatusAction({ questId: first.id, status: "deleted" }),
    ).resolves.toBeUndefined();
    await expect(getGrimoire(owner.id, first.id)).resolves.toMatchObject({
      name,
      status: "deleted",
    });
    await expect(
      inviteToGrimoireAction({ questId: first.id, email }),
    ).resolves.toMatchObject({ kind: "saved" });

    const invitee = await accountOf(email);

    await expect(listPendingGrimoires(invitee.id)).resolves.toMatchObject([
      { questId: first.id },
    ]);
    await expect(
      removeFromGrimoireAction({ questId: first.id, person: owner.id }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(getGrimoire(owner.id, first.id)).resolves.toBeDefined();
    await expect(
      removeFromGrimoireAction({ questId: first.id, person: other.id }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(getGrimoire(other.id, first.id)).resolves.toBeUndefined();
  });
});
