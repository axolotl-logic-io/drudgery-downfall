// Multi-user grimoires made through the membership writes, as on the Members
// tab and in invitations on Grimoires, for the server and Playwright tests.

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

// Invites the address to the grimoire as inviter, now.
function invite(
  inviter: User,
  grimoireId: GrimoireId,
  email: string,
): Promise<InviteResult> {
  return inviteToGrimoire(
    inviter.id,
    { grimoireId, email, origin: SITE },
    new Date(),
  );
}

// The account the address has, which inviting it made if it had none.
async function accountOf(email: string): Promise<User> {
  const user = await findUserByEmail(email);
  if (user === undefined) {
    throw new Error(`${email} has no account`);
  }
  return user;
}

// Makes user an accepted member of the owner's grimoire, as inviting them and
// their accepting from Grimoires does.
async function addMember(
  owner: User,
  grimoireId: GrimoireId,
  user: User,
): Promise<void> {
  const invited = await invite(owner, grimoireId, user.email);
  if (invited.kind !== "invited") {
    throw new Error(`Inviting a member answered ${invited.kind}`);
  }
  if ((await answerInvitation(user.id, grimoireId, "accept")) !== "accepted") {
    throw new Error("The member's invitation wasn't accepted");
  }
}

// Leaves user with a pending invitation to the owner's grimoire.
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

// Makes user a member of the owner's grimoire, then removes them, as the
// owner's Remove does: a former member.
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
  if (outcome !== "removed") {
    throw new Error("The member wasn't removed");
  }
}

// A user who owns two grimoires.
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

// A grimoire with its owner and one member.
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
