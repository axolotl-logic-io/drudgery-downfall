import { t } from "#tests/shared/site-text.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  findUserByEmail,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answer-writes.ts";
import {
  type InviteResult,
  inviteToGrimoire,
} from "@/server/features/grimoires/invitation-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";

const SITE = "http://localhost:3494";

function invite(
  inviter: User,
  grimoireId: GrimoireId,
  email: string,
): Promise<InviteResult> {
  return inviteToGrimoire(
    t,
    inviter.id,
    { grimoireId, email, origin: SITE },
    new Date(),
  );
}

async function accountOf(email: string): Promise<User> {
  const user = await findUserByEmail(email);
  if (user === undefined) {
    throw new Error(`${email} has no account`);
  }
  return user;
}

async function addInvitee(
  owner: User,
  grimoireId: GrimoireId,
  user: User,
): Promise<void> {
  const invited = await invite(owner, grimoireId, user.email);
  if (invited.kind !== "invited") {
    throw new Error(`Inviting answered ${invited.kind}`);
  }
}

async function addMember(
  owner: User,
  grimoireId: GrimoireId,
  user: User,
): Promise<void> {
  await addInvitee(owner, grimoireId, user);
  if ((await answerInvitation(user.id, grimoireId, "accept")) !== "accepted") {
    throw new Error("The member's invitation wasn't accepted");
  }
}

async function addRemovedMember(
  owner: User,
  grimoireId: GrimoireId,
  user: User,
): Promise<void> {
  await addMember(owner, grimoireId, user);
  const outcome = await removeFromGrimoire(owner.id, {
    grimoireId,
    person: user.id,
  });
  if (outcome !== "member") {
    throw new Error("The member wasn't removed");
  }
}

async function ownerWithTwoGrimoires(): Promise<{
  readonly owner: User;
  readonly first: Grimoire;
  readonly second: Grimoire;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const [first, second] = await Promise.all([data.grimoire(), data.grimoire()]);
  return { owner, first, second };
}

async function sharedGrimoire(name?: string): Promise<{
  readonly owner: User;
  readonly member: User;
  readonly grimoire: Grimoire;
}> {
  const [owner, member] = await Promise.all([testUser(), testUser()]);
  const grimoire = await testData(owner).grimoire(name);
  await addMember(owner, grimoire.id, member);
  return { owner, member, grimoire };
}

export {
  accountOf,
  addInvitee,
  addMember,
  addRemovedMember,
  invite,
  ownerWithTwoGrimoires,
  sharedGrimoire,
};
