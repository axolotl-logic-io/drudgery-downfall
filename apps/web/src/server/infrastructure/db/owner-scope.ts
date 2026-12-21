// The only access predicates: every query on user data builds its where
// from these, so a row that the acting user may not reach is never read or
// written, and a foreign id reads as not found, exactly as an unknown id
// does.
//
// A quest belongs to its owner, the user who made it, and is open to its
// owner and its accepted members (quest_members). Everything reached
// through a quest is open to everyone the quest is open to: its lists and
// their list items and changes, its tally totals, and its members and
// pending invitations. No one can remove the owner. The quest's day starts at midnight in its owner's time zone, so
// reading a quest reads its owner's time zone too
// (src/server/infrastructure/db/grimoire-today.ts), which names no one.
//
// A Zotero Collection list is reached through its quest like any list:
// everyone the quest is open to may see its references, checkmarks and
// sync results, and mark its references, which leaves pending changes that
// they all share. Only the quest's owner may set it up, change its
// settings, discard its pending changes, remove it or sync it, which sends
// those changes to Zotero with the owner's own Zotero connection. A Zotero
// connection, and an OAuth request that may become one, belong to their
// user alone, and no page or response shows their keys
// (src/server/writes/zotero/zotero-connection-store.ts).
//
// A pending quest invitation is not membership: it opens nothing of the
// quest to its invitee but the quest's name, the inviter's name and the
// invitation itself, which the invitee alone may accept or decline.
//
// An account owns its events. Quest members and the owner can see the dates
// its tasks were checked off, which give the tasks’ streaks.
//
// Each predicate is SQL for a where clause or a join, on the table it names.
import { and, eq, exists, inArray, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { events } from "@/server/infrastructure/db/tables/events.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/infrastructure/db/tables/grimoire-members.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passageChanges } from "@/server/infrastructure/db/tables/passage-changes.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/infrastructure/db/tables/passages.ts";
import { tallyDays } from "@/server/infrastructure/db/tables/tallies.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/infrastructure/db/tables/zotero.ts";
import type { UserId } from "@/shared/domain/ids.ts";

// A `quests` row of owner's: one owner made.
function grimoireOwnedBy(owner: UserId): SQL {
  return eq(quests.userId, owner);
}

// A `quests` row open to user: their own, or one they accepted an
// invitation to.
function grimoireOpenTo(user: UserId): SQL {
  return sql`(${grimoireOwnedBy(user)} or ${exists(
    new QueryBuilder()
      .select({ questId: grimoireMembers.questId })
      .from(grimoireMembers)
      .where(
        and(
          eq(grimoireMembers.questId, quests.id),
          eq(grimoireMembers.userId, user),
        ),
      ),
  )})`;
}

// The ids of the quests open to user, as a subquery, which drizzle
// parenthesizes.
function openGrimoireIds(user: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: quests.id })
    .from(quests)
    .where(grimoireOpenTo(user))}`;
}

// The ids of the quests owner owns, as a subquery.
function ownedGrimoireIds(owner: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: quests.id })
    .from(quests)
    .where(grimoireOwnedBy(owner))}`;
}

// A `quests` row that invitee has a pending invitation to: open to them
// for its name alone, at the top of Quests, until they accept it.
function grimoirePendingFor(invitee: UserId): SQL {
  return exists(
    new QueryBuilder()
      .select({ id: grimoireInvitations.id })
      .from(grimoireInvitations)
      .where(
        and(
          eq(grimoireInvitations.questId, quests.id),
          eq(grimoireInvitations.inviteeId, invitee),
        ),
      ),
  );
}

function passageOpenTo(user: UserId): SQL {
  return inArray(passages.questId, openGrimoireIds(user));
}

// A `lists` row of a quest owner owns, for what only the owner may do to
// a list, such as removing a Zotero Collection list.
function passageOwnedBy(owner: UserId): SQL {
  return inArray(passages.questId, ownedGrimoireIds(owner));
}

// A `zotero_lists` row of a quest open to user.
function zoteroPassageOpenTo(user: UserId): SQL {
  return inArray(zoteroPassages.questId, openGrimoireIds(user));
}

// A `zotero_lists` row of a quest owner owns, whose settings and syncs are
// theirs alone.
function zoteroPassageOwnedBy(owner: UserId): SQL {
  return inArray(zoteroPassages.questId, ownedGrimoireIds(owner));
}

// A `zotero_references` row of a quest open to user, who may see it and
// mark it.
function zoteroReferenceOpenTo(user: UserId): SQL {
  return inArray(zoteroReferences.questId, openGrimoireIds(user));
}

// A `zotero_references` row of a quest owner owns.
function zoteroReferenceOwnedBy(owner: UserId): SQL {
  return inArray(zoteroReferences.questId, ownedGrimoireIds(owner));
}

// A `zotero_notes` row of a quest open to user.
function zoteroNoteOpenTo(user: UserId): SQL {
  return inArray(zoteroNotes.questId, openGrimoireIds(user));
}

// A `zotero_notes` row of a quest owner owns.
function zoteroNoteOwnedBy(owner: UserId): SQL {
  return inArray(zoteroNotes.questId, ownedGrimoireIds(owner));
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
  return inArray(tasks.questId, openGrimoireIds(user));
}

// A `tally_days` row of a quest open to user: a tally's total on a date,
// which everyone in the quest may see and change.
function tallyDayOpenTo(user: UserId): SQL {
  return inArray(tallyDays.questId, openGrimoireIds(user));
}

function openPassageIds(user: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: passages.id })
    .from(passages)
    .where(passageOpenTo(user))}`;
}

function passageChangeOpenTo(user: UserId): SQL {
  return inArray(passageChanges.listId, openPassageIds(user));
}

// A `passage_schedules` row of a list open to user, who may see and change
// it.
function passageScheduleOpenTo(user: UserId): SQL {
  return inArray(passageSchedules.listId, openPassageIds(user));
}

// A `quest_members` row of a quest open to user, who may see the member
// and remove them, themselves included.
function grimoireMemberOpenTo(user: UserId): SQL {
  return inArray(grimoireMembers.questId, openGrimoireIds(user));
}

// A `quest_invitations` row of a quest open to user, who may see it, send
// it again or withdraw it.
function grimoireInvitationOpenTo(user: UserId): SQL {
  return inArray(grimoireInvitations.questId, openGrimoireIds(user));
}

// A `quest_invitations` row to invitee, which invitee alone may accept or
// decline.
function grimoireInvitationTo(invitee: UserId): SQL {
  return eq(grimoireInvitations.inviteeId, invitee);
}

// An event's counts belong to the user who gained them, whatever quest
// they gained them in.
function eventOwnedBy(owner: UserId): SQL {
  return eq(events.userId, owner);
}

// A checking-off event in a quest open to user, for its task's streak:
// read its task and date alone, never who gained it.
function checkOffInGrimoireOpenTo(user: UserId): SQL {
  return sql`(${eq(events.event, "checking-off")} and ${inArray(
    events.questId,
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
  zoteroNoteOpenTo,
  zoteroNoteOwnedBy,
  zoteroPassageOpenTo,
  zoteroPassageOwnedBy,
  zoteroReferenceOpenTo,
  zoteroReferenceOwnedBy,
};
