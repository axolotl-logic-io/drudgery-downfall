// The access predicates for everything reached through a grimoire, and for a
// user's own Zotero connection, events and invitations. Every query on these
// builds its where from them, so a row that the acting user may not reach is
// never read or written, and a foreign id reads as not found, exactly as an
// unknown id does.
//
// The other rows that belong to one account are its pinned grimoires, its
// timer, its own fights, its word changes and the healing it shares in. They
// have no predicate here: their queries compare the table's user_id with the
// acting user themselves. A new query on them must do the same.
//
// A grimoire belongs to its owner, the user who made it, and is open to its
// owner and its accepted members (grimoire_members). Everything reached through a
// grimoire is open to everyone the grimoire is open to: its passages and their
// tasks and changes, its tally totals, and its members and pending invitations.
// No one can remove the owner. The grimoire's day starts at midnight in its
// owner's time zone, so reading a grimoire reads its owner's time zone too
// (src/server/shared/db/grimoire-today.ts), which names no one.
//
// A Zotero List passage is reached through its grimoire like any passage:
// everyone the grimoire is open to may see its references, checkmarks and sync
// results, and mark its references. Only the grimoire's owner may set it up,
// change its settings, remove it or sync it, which reads the owner's library
// with their own Zotero connection. A Zotero connection, and an OAuth request
// that may become one, belong to their user alone, and no page or response
// shows their keys (src/server/features/zotero/zotero-connection-writes.ts).
//
// A pending grimoire invitation is not membership: it opens nothing of the
// grimoire to its invitee but the grimoire's name, the inviter's name and the
// invitation itself, which the invitee alone may accept or decline.
//
// An account owns its events. Grimoire members and the owner can see the dates
// its tasks were checked off, which give the tasks’ streaks.
//
// Each predicate is SQL for a where clause or a join, on the table it names.
import { and, eq, exists, inArray, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

// A `grimoires` row of owner's: one owner made.
function grimoireOwnedBy(owner: UserId): SQL {
  return eq(grimoires.userId, owner);
}

// A `grimoires` row open to user: their own, or one they accepted an
// invitation to.
function grimoireOpenTo(user: UserId): SQL {
  return sql`(${grimoireOwnedBy(user)} or ${exists(
    new QueryBuilder()
      .select({ grimoireId: grimoireMembers.grimoireId })
      .from(grimoireMembers)
      .where(
        and(
          eq(grimoireMembers.grimoireId, grimoires.id),
          eq(grimoireMembers.userId, user),
        ),
      ),
  )})`;
}

// The ids of the grimoires open to user, as a subquery, which drizzle
// parenthesizes.
function openGrimoireIds(user: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(grimoireOpenTo(user))}`;
}

// The ids of the grimoires owner owns, as a subquery.
function ownedGrimoireIds(owner: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(grimoireOwnedBy(owner))}`;
}

// A `grimoires` row that invitee has a pending invitation to: open to them for its
// name alone, at the top of Grimoires, until they accept it.
function grimoirePendingFor(invitee: UserId): SQL {
  return exists(
    new QueryBuilder()
      .select({ id: grimoireInvitations.id })
      .from(grimoireInvitations)
      .where(
        and(
          eq(grimoireInvitations.grimoireId, grimoires.id),
          eq(grimoireInvitations.inviteeId, invitee),
        ),
      ),
  );
}

function passageOpenTo(user: UserId): SQL {
  return inArray(passages.grimoireId, openGrimoireIds(user));
}

// A `passages` row of a grimoire owner owns, for what only the owner may do to a
// passage, such as removing a Zotero List passage.
function passageOwnedBy(owner: UserId): SQL {
  return inArray(passages.grimoireId, ownedGrimoireIds(owner));
}

// A `zotero_passages` row of a grimoire open to user.
function zoteroPassageOpenTo(user: UserId): SQL {
  return inArray(zoteroPassages.grimoireId, openGrimoireIds(user));
}

// A `zotero_passages` row of a grimoire owner owns, whose settings and syncs are
// theirs alone.
function zoteroPassageOwnedBy(owner: UserId): SQL {
  return inArray(zoteroPassages.grimoireId, ownedGrimoireIds(owner));
}

// A `zotero_references` row of a grimoire open to user, who may see it and mark
// it.
function zoteroReferenceOpenTo(user: UserId): SQL {
  return inArray(zoteroReferences.grimoireId, openGrimoireIds(user));
}

// A `zotero_references` row of a grimoire owner owns.
function zoteroReferenceOwnedBy(owner: UserId): SQL {
  return inArray(zoteroReferences.grimoireId, ownedGrimoireIds(owner));
}

// A `zotero_connections` row of owner's: their own.
function zoteroConnectionOwnedBy(owner: UserId): SQL {
  return eq(zoteroConnections.userId, owner);
}

// A `zotero_authorizations` row of owner's: their own OAuth request.
function zoteroAuthorizationOwnedBy(owner: UserId): SQL {
  return eq(zoteroAuthorizations.userId, owner);
}

function taskOpenTo(user: UserId): SQL {
  return inArray(tasks.grimoireId, openGrimoireIds(user));
}

// A `tally_days` row of a grimoire open to user: a tally's total on a date,
// which everyone in the grimoire may see and change.
function tallyDayOpenTo(user: UserId): SQL {
  return inArray(tallyDays.grimoireId, openGrimoireIds(user));
}

function openPassageIds(user: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: passages.id })
    .from(passages)
    .where(passageOpenTo(user))}`;
}

function passageChangeOpenTo(user: UserId): SQL {
  return inArray(passageChanges.passageId, openPassageIds(user));
}

// A `passage_schedules` row of a passage open to user, who may see and change
// it.
function passageScheduleOpenTo(user: UserId): SQL {
  return inArray(passageSchedules.passageId, openPassageIds(user));
}

// A `grimoire_members` row of a grimoire open to user, who may see the member and
// remove them, themselves included.
function grimoireMemberOpenTo(user: UserId): SQL {
  return inArray(grimoireMembers.grimoireId, openGrimoireIds(user));
}

// A `grimoire_invitations` row of a grimoire open to user, who may see it, send it
// again or withdraw it.
function grimoireInvitationOpenTo(user: UserId): SQL {
  return inArray(grimoireInvitations.grimoireId, openGrimoireIds(user));
}

// A `grimoire_invitations` row to invitee, which invitee alone may accept or
// decline.
function grimoireInvitationTo(invitee: UserId): SQL {
  return eq(grimoireInvitations.inviteeId, invitee);
}

// An event's counts belong to the user who gained them, whatever grimoire they
// gained them in.
function eventOwnedBy(owner: UserId): SQL {
  return eq(events.userId, owner);
}

// A checking-off event in a grimoire open to user, for its task's streak:
// read its task and date alone, never who gained it.
function checkOffInGrimoireOpenTo(user: UserId): SQL {
  return sql`(${eq(events.event, "checking-off")} and ${inArray(
    events.grimoireId,
    openGrimoireIds(user),
  )})`;
}

export {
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
  passageOwnedBy,
  passageScheduleOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
  zoteroAuthorizationOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOpenTo,
  zoteroPassageOwnedBy,
  zoteroReferenceOpenTo,
  zoteroReferenceOwnedBy,
};
