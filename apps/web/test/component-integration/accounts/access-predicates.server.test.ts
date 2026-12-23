// Access to a shared grimoire, against the test database: the access
// predicates of src/server/shared/db/owner-scope.ts open its rows to its owner
// and its accepted member alone, not to a pending invitee, a removed member or
// a stranger.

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
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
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

// For each predicate, whether it opens the shared grimoire's rows of its table
// to the user.
function predicateProbes({
  grimoire,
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
  const thisGrimoire = eq(grimoires.id, grimoire.id);
  return {
    grimoireOwnedBy: opens(grimoires, thisGrimoire, grimoireOwnedBy),
    grimoireOpenTo: opens(grimoires, thisGrimoire, grimoireOpenTo),
    "grimoireOpenTo, the owner's other grimoire": opens(
      grimoires,
      eq(grimoires.id, otherGrimoire.id),
      grimoireOpenTo,
    ),
    grimoirePendingFor: opens(grimoires, thisGrimoire, grimoirePendingFor),
    passageOpenTo: opens(
      passages,
      eq(passages.grimoireId, grimoire.id),
      passageOpenTo,
    ),
    taskOpenTo: opens(tasks, eq(tasks.grimoireId, grimoire.id), taskOpenTo),
    passageChangeOpenTo: opens(
      passageChanges,
      eq(passageChanges.passageId, tasksPassage.id),
      passageChangeOpenTo,
    ),
    grimoireMemberOpenTo: opens(
      grimoireMembers,
      eq(grimoireMembers.grimoireId, grimoire.id),
      grimoireMemberOpenTo,
    ),
    grimoireInvitationOpenTo: opens(
      grimoireInvitations,
      eq(grimoireInvitations.grimoireId, grimoire.id),
      grimoireInvitationOpenTo,
    ),
    grimoireInvitationTo: opens(
      grimoireInvitations,
      eq(grimoireInvitations.grimoireId, grimoire.id),
      grimoireInvitationTo,
    ),
    // The member's check-off, which streaks read for everyone in the grimoire.
    checkOffInGrimoireOpenTo: opens(
      events,
      eq(events.grimoireId, grimoire.id),
      checkOffInGrimoireOpenTo,
    ),
    tallyDayOpenTo: opens(
      tallyDays,
      eq(tallyDays.grimoireId, grimoire.id),
      tallyDayOpenTo,
    ),
    // The owner's event for adding the first task.
    eventOwnedBy: opens(
      events,
      and(
        eq(events.grimoireId, grimoire.id),
        eq(events.userId, users.owner.id),
        eq(events.source, first.id),
      ),
      eventOwnedBy,
    ),
  };
}

// Who each predicate opens the shared grimoire's rows to: the owner and
// accepted members, unless the predicate says otherwise.
const OPEN_TO_OWNER_AND_MEMBER: readonly Role[] = ["owner", "member"];
const EXPECTED_REACH: Readonly<Record<string, readonly Role[]>> = {
  grimoireOwnedBy: ["owner"],
  grimoireOpenTo: OPEN_TO_OWNER_AND_MEMBER,
  "grimoireOpenTo, the owner's other grimoire": ["owner"],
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

describe("access to a shared grimoire", () => {
  test("the access predicates open the grimoire to its owner and member alone", async () => {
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
      readTasksNow(shared.users.owner.id, shared.grimoire.id, shared.ideas.id),
    ).resolves.toMatchObject([{ text: "Bisque first" }]);
  });
});
