import { describe, expect, test } from "vitest";
import {
  listGrimoires,
  listPendingGrimoires,
} from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { matching } from "#tests/runners/vitest/shared/matchers.mts";
import {
  addInvitee,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import { listGrimoirePeople } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { answerInvitationAction } from "@/actions/features/grimoires/membership-actions.ts";
import { PENDING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { AnswerInvitationResult } from "@/domain/features/grimoires/membership.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";

// The answer that takes the invitation off the page.
const GONE: AnswerInvitationResult = {
  kind: "problem",
  text: PENDING_COPY.failed,
  isGone: true,
};

describe("answering an invitation to a grimoire", () => {
  test("accepting one pending grimoire leaves the others pending, and can't be done twice", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const user = await testUser();
    await addInvitee(owner, first.id, user);
    await addInvitee(owner, second.id, user);
    await signIn(user);

    await expect(
      answerInvitationAction({ grimoireId: first.id, accept: true }),
    ).resolves.toStrictEqual({ kind: "saved" });
    expect((await listGrimoires(user.id)).map(({ id }) => id)).toStrictEqual([
      first.id,
    ]);
    await expect(listPendingGrimoires(user.id)).resolves.toMatchObject([
      { grimoireId: second.id },
    ]);
    await expect(
      answerInvitationAction({ grimoireId: first.id, accept: true }),
    ).resolves.toStrictEqual(GONE);
  });

  test("declining removes the invitation for good, without opening the grimoire", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    await addInvitee(owner, first.id, user);
    await signIn(user);

    await expect(
      answerInvitationAction({ grimoireId: first.id, accept: false }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(listPendingGrimoires(user.id)).resolves.toStrictEqual([]);
    await expect(
      answerInvitationAction({ grimoireId: first.id, accept: true }),
    ).resolves.toStrictEqual(GONE);
    await expect(getGrimoire(user.id, first.id)).resolves.toBeUndefined();
  });

  test("answering an invitation withdrawn meanwhile fails and refreshes the invitations", async () => {
    expect.hasAssertions();

    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    await addInvitee(owner, first.id, user);

    await expect(
      removeFromGrimoire(owner.id, { grimoireId: first.id, person: user.id }),
    ).resolves.toBe("removed");

    await signIn(user);

    await expect(
      doesWriteExpireRead(
        () => listPendingGrimoires(user.id),
        async () => {
          await expect(
            answerInvitationAction({ grimoireId: first.id, accept: true }),
          ).resolves.toStrictEqual(GONE);
        },
      ),
    ).resolves.toBe(true);
    await expect(listPendingGrimoires(user.id)).resolves.toStrictEqual([]);
    await expect(getGrimoire(user.id, first.id)).resolves.toBeUndefined();
  });

  test("an invitation shows only the grimoire's name and inviter, and opens nothing", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    await addInvitee(owner, first.id, user);

    await expect(listPendingGrimoires(user.id)).resolves.toStrictEqual([
      {
        grimoireId: first.id,
        name: first.name,
        invitedBy: owner.email,
        invitedAt: matching.any(Date),
      },
    ]);
    await expect(
      listGrimoirePeople(user.id, first.id),
    ).resolves.toBeUndefined();
    await expect(listGrimoires(user.id)).resolves.toStrictEqual([]);
  });
});
