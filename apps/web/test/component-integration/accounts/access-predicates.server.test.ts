// use_case_grimoire_member_access against the test database: the access
// predicates of src/server/shared/db/owner-scope.ts open a shared quest's rows
// to its owner and its accepted member alone, not to a pending invitee, a
// removed member or a stranger.

import { and, eq, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, test } from "vitest";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  checkOffInGrimoireOpenTo,
  eventOwnedBy,
  grimoireInvitationOpenTo,
  grimoireInvitationTo,
  grimoireMemberOpenTo,
  grimoireOpenTo,
  grimoireOwnedBy,
  grimoirePendingFor,
  passageChangeOpenTo,
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { readTasksNow } from "../../support/test-database/page-reads-test-kit.ts";
import {
  ROLES,
  type Role,
  type SharedGrimoire,
  sharedGrimoire,
} from "./shared-grimoire-test-kit.ts";

type Probe = (user: UserId) => Promise<boolean>;

// For each predicate, whether it opens the shared quest's rows of its table
// to the user.
function predicateProbes({
  quest,
  otherGrimoire,
  tasksPassage,
  first,
  users,
}: SharedGrimoire): Readonly<Record<string, Probe>> {
  // Whether the predicate opens any of the table's rows that match.
  function opens(
    table: PgTable,
    rows: SQL | undefined,
    predicate: (user: UserId) => SQL | undefined,
  ): Probe {
    return async (user: UserId): Promise<boolean> =>
      (await getDb().$count(table, and(rows, predicate(user)))) > 0;
  }
  const thisQuest = eq(quests.id, quest.id);
  return {
    grimoireOwnedBy: opens(quests, thisQuest, grimoireOwnedBy),
    grimoireOpenTo: opens(quests, thisQuest, grimoireOpenTo),
    "questOpenTo, the owner's other quest": opens(
      quests,
      eq(quests.id, otherGrimoire.id),
      grimoireOpenTo,
    ),
    grimoirePendingFor: opens(quests, thisQuest, grimoirePendingFor),
    passageOpenTo: opens(
      passages,
      eq(passages.questId, quest.id),
      passageOpenTo,
    ),
    taskOpenTo: opens(tasks, eq(tasks.questId, quest.id), taskOpenTo),
    passageChangeOpenTo: opens(
      passageChanges,
      eq(passageChanges.listId, tasksPassage.id),
      passageChangeOpenTo,
    ),
    grimoireMemberOpenTo: opens(
      grimoireMembers,
      eq(grimoireMembers.questId, quest.id),
      grimoireMemberOpenTo,
    ),
    grimoireInvitationOpenTo: opens(
      grimoireInvitations,
      eq(grimoireInvitations.questId, quest.id),
      grimoireInvitationOpenTo,
    ),
    grimoireInvitationTo: opens(
      grimoireInvitations,
      eq(grimoireInvitations.questId, quest.id),
      grimoireInvitationTo,
    ),
    // The member's check-off, which streaks read for everyone in the quest.
    checkOffInGrimoireOpenTo: opens(
      events,
      eq(events.questId, quest.id),
      checkOffInGrimoireOpenTo,
    ),
    tallyDayOpenTo: opens(
      tallyDays,
      eq(tallyDays.questId, quest.id),
      tallyDayOpenTo,
    ),
    // The owner's event for adding the first task.
    eventOwnedBy: opens(
      events,
      and(
        eq(events.questId, quest.id),
        eq(events.userId, users.owner.id),
        eq(events.source, first.id),
      ),
      eventOwnedBy,
    ),
  };
}

// Who each predicate opens the shared quest's rows to: the owner and
// accepted members, unless the predicate says otherwise.
const OPEN_TO_OWNER_AND_MEMBER: readonly Role[] = ["owner", "member"];
const EXPECTED_REACH: Readonly<Record<string, readonly Role[]>> = {
  grimoireOwnedBy: ["owner"],
  grimoireOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  "questOpenTo, the owner's other quest": ["owner"],
  grimoirePendingFor: ["pending invitee"],
  passageOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  taskOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  passageChangeOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  grimoireMemberOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  grimoireInvitationOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  grimoireInvitationTo: ["pending invitee"],
  checkOffInGrimoireOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  tallyDayOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  eventOwnedBy: ["owner"],
};

describe("use_case_grimoire_member_access", () => {
  test("the access predicates open the quest to its owner and member alone", async () => {
    const shared = await sharedGrimoire();
    const probes = predicateProbes(shared);
    const reach = Object.fromEntries(
      await Promise.all(
        Object.entries(probes).map(
          async ([name, probe]): Promise<readonly [string, Role[]]> => {
            const opened = await Promise.all(
              ROLES.map(async (role) => ({
                role,
                open: await probe(shared.users[role].id),
              })),
            );
            return [
              name,
              opened.filter(({ open }) => open).map(({ role }) => role),
            ];
          },
        ),
      ),
    );

    expect(reach).toStrictEqual(EXPECTED_REACH);
    await expect(
      readTasksNow(shared.users.owner.id, shared.quest.id, shared.ideas.id),
    ).resolves.toMatchObject([{ text: "Bisque first" }]);
  });
});
