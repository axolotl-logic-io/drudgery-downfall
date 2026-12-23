// Multi-user grimoires against the test database: how they are listed, what
// accepted members may do, and removing or leaving.

import { describe, expect, test } from "vitest";
import { changeGrimoireStatusAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import {
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/features/grimoires/membership-actions.ts";
import { renameGrimoireAction } from "@/actions/features/grimoires/rename-grimoire-action.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import {
  listGrimoires,
  listPendingGrimoires,
  readGrimoireEntries,
} from "../../support/grimoires/grimoire-list-test-kit.ts";
import {
  accountOf,
  addMember,
  ownerWithTwoGrimoires,
  sharedGrimoire,
} from "../../support/grimoires/grimoire-members-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { startingPassages } from "../../support/test-database/page-reads-test-kit.ts";
import {
  testAddress,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { formOf } from "../test-database/form-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import { signIn } from "../test-database/session-test-kit.ts";
import { isGrimoirePageNotFound } from "./missing-grimoire-test-kit.tsx";

// How the grimoire with the id is shared, in a list of grimoires.
function sharingOf(grimoires: readonly Grimoire[], id: string): unknown {
  return grimoires.find((grimoire) => grimoire.id === id)?.sharing;
}

describe("removing a member from a grimoire", () => {
  test("a removed member's grimoire page can't be found", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    await removeFromGrimoire(owner.id, {
      grimoireId: grimoire.id,
      person: member.id,
    });
    await signIn(member);

    await expect(getGrimoire(member.id, grimoire.id)).resolves.toBeUndefined();

    await expect(isGrimoirePageNotFound(grimoire.id)).resolves.toBe(true);
  });
});

describe("how a grimoire is shared, wherever grimoires are listed", () => {
  test("the owner's grimoire with members is shared, a member sees its owner, and private grimoires stay unmarked", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const member = await testUser();
    await saveUserName(owner.id, "Rowan Owner");
    await addMember(owner, first.id, member);
    const own = await testData(member).grimoire();

    const { tasks } = await startingPassages(member.id, first.id);

    await expect(
      writePassageContents(member.id, first.id, tasks.id, {
        kind: "add",
        text: "Sketch the shared grimoire",
      }),
    ).resolves.toMatchObject({ kind: "saved" });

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
    expect(newest?.grimoire).toMatchObject({
      id: first.id,
      sharing: { kind: "joined", owner: "Rowan Owner" },
    });
  });
});

describe("grimoire members", () => {
  test("a member can rename and delete the grimoire, invite people and remove other members, but not its owner", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    const other = await testUser();
    await addMember(owner, grimoire.id, other);
    const name = "Shared work";
    const email = testAddress();
    await signIn(member);

    await expect(
      renameGrimoireAction(
        { kind: "idle" },
        formOf({ grimoireId: grimoire.id, name }),
      ),
    ).resolves.toMatchObject({ kind: "saved", name });
    await expect(
      changeGrimoireStatusAction({
        grimoireId: grimoire.id,
        status: "deleted",
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(getGrimoire(owner.id, grimoire.id)).resolves.toMatchObject({
      name,
      status: "deleted",
    });
    await expect(
      inviteToGrimoireAction({ grimoireId: grimoire.id, email }),
    ).resolves.toMatchObject({ kind: "saved" });

    const invitee = await accountOf(email);

    await expect(listPendingGrimoires(invitee.id)).resolves.toMatchObject([
      { grimoireId: grimoire.id },
    ]);
    await expect(
      removeFromGrimoireAction({ grimoireId: grimoire.id, person: owner.id }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(getGrimoire(owner.id, grimoire.id)).resolves.toBeDefined();
    await expect(
      removeFromGrimoireAction({ grimoireId: grimoire.id, person: other.id }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(getGrimoire(other.id, grimoire.id)).resolves.toBeUndefined();
  });

  test("removing or inviting when it is too late refreshes what the member sees", async () => {
    const { owner, member, grimoire } = await sharedGrimoire();
    await removeFromGrimoire(owner.id, {
      grimoireId: grimoire.id,
      person: member.id,
    });
    const own = await testData(member).grimoire();
    await signIn(member);

    await expect(
      doesWriteExpireRead(
        () => getGrimoire(member.id, own.id),
        () =>
          removeFromGrimoireAction({
            grimoireId: grimoire.id,
            person: owner.id,
          }),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(
        () => getGrimoire(member.id, own.id),
        () =>
          inviteToGrimoireAction({
            grimoireId: grimoire.id,
            email: testAddress(),
          }),
      ),
    ).resolves.toBe(true);
  });

  test("malformed requests are answered", async () => {
    await signIn(await testUser());

    await expect(
      removeFromGrimoireAction({ grimoireId: "fox" }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(
      inviteToGrimoireAction({ grimoireId: "fox", email: testAddress() }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: GRIMOIRE_COPY.unavailable,
    });
  });
});
