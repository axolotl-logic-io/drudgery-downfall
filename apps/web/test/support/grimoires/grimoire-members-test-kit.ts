// Multi-user quests made through the membership writes, as on the Members tab
// and in invitations on Quests, for the server, system and acceptance tests.

import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { answerInvitation } from "@/server/features/grimoires/invitation-answers.ts";
import {
  type InviteResult,
  inviteToGrimoire,
} from "@/server/features/grimoires/invitation-writes.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { testData } from "../test-database/data-test-kit.ts";
import { findUserByEmail, testUser } from "../test-database/user-test-kit.ts";

const SITE = "http://localhost:3494";

// Invites the address to the quest as inviter, now.
function invite(
  inviter: User,
  questId: GrimoireId,
  email: string,
): Promise<InviteResult> {
  return inviteToGrimoire(
    inviter.id,
    { questId, email, origin: SITE },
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

// Makes user an accepted member of the owner's quest, as inviting them and
// their accepting from Quests does.
async function addMember(
  owner: User,
  questId: GrimoireId,
  user: User,
): Promise<void> {
  const invited = await invite(owner, questId, user.email);
  if (invited.kind !== "invited") {
    throw new Error(`Inviting a member answered ${invited.kind}`);
  }
  if ((await answerInvitation(user.id, questId, "accept")) !== "accepted") {
    throw new Error("The member's invitation wasn't accepted");
  }
}

// Leaves user with a pending invitation to the owner's quest.
async function addInvitee(
  owner: User,
  questId: GrimoireId,
  user: User,
): Promise<void> {
  const invited = await invite(owner, questId, user.email);
  if (invited.kind !== "invited") {
    throw new Error(`Inviting answered ${invited.kind}`);
  }
}

// Makes user a member of the owner's quest, then removes them, as the
// owner's Remove does: a former member.
async function addRemovedMember(
  owner: User,
  questId: GrimoireId,
  user: User,
): Promise<void> {
  await addMember(owner, questId, user);
  const outcome = await removeFromGrimoire(owner.id, {
    questId,
    person: user.id,
  });
  if (outcome !== "removed") {
    throw new Error("The member wasn't removed");
  }
}

// A user who owns two quests.
async function ownerWithTwoGrimoires(): Promise<{
  readonly owner: User;
  readonly first: Grimoire;
  readonly second: Grimoire;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const [first, second] = await Promise.all([data.quest(), data.quest()]);
  return { owner, first, second };
}

// A quest with its owner and one member.
async function sharedQuest(name?: string): Promise<{
  readonly owner: User;
  readonly member: User;
  readonly quest: Grimoire;
}> {
  const [owner, member] = await Promise.all([testUser(), testUser()]);
  const quest = await testData(owner).quest(name);
  await addMember(owner, quest.id, member);
  return { owner, member, quest };
}

export {
  accountOf,
  addInvitee,
  addMember,
  addRemovedMember,
  invite,
  ownerWithTwoGrimoires,
  sharedQuest,
};
