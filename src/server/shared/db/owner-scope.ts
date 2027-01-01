import { and, eq, exists, inArray, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goalLabels } from "@/server/shared/db/tables/goal-labels.ts";
import { goalInvitations, goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { LIST_PASSAGE_KINDS, PASSAGE_KINDS } from "@/shared/constants/passages.ts";

/** One user, or the column that holds each user of a statement about several. */
type UserRef = UserId | SQL<UserId>;

function goalOwnedBy(owner: UserRef): SQL {
  return eq(goals.userId, owner);
}

function goalOpenTo(user: UserRef): SQL {
  return sql`(${goalOwnedBy(user)} or ${exists(
    new QueryBuilder()
      .select({ goalId: goalMembers.goalId })
      .from(goalMembers)
      .where(and(eq(goalMembers.goalId, goals.id), eq(goalMembers.userId, user))),
  )})`;
}

function openGoalIds(user: UserId): SQL {
  return sql`${new QueryBuilder().select({ id: goals.id }).from(goals).where(goalOpenTo(user))}`;
}

function ownedGoalIds(owner: UserId): SQL {
  return sql`${new QueryBuilder().select({ id: goals.id }).from(goals).where(goalOwnedBy(owner))}`;
}

function goalPendingFor(invitee: UserId): SQL {
  return exists(
    new QueryBuilder()
      .select({ id: goalInvitations.id })
      .from(goalInvitations)
      .where(and(eq(goalInvitations.goalId, goals.id), eq(goalInvitations.inviteeId, invitee))),
  );
}

/** The database can also hold kinds that the site no longer shows. */
function isShownKind(): SQL {
  return inArray(passages.type, [...PASSAGE_KINDS]);
}

function passageOpenTo(user: UserId): SQL {
  return sql`(${inArray(passages.goalId, openGoalIds(user))} and ${isShownKind()})`;
}

function passageOwnedBy(owner: UserId): SQL {
  return sql`(${inArray(passages.goalId, ownedGoalIds(owner))} and ${isShownKind()})`;
}

function zoteroPassageOpenTo(user: UserId): SQL {
  return inArray(zoteroPassages.goalId, openGoalIds(user));
}

function zoteroPassageOwnedBy(owner: UserId): SQL {
  return inArray(zoteroPassages.goalId, ownedGoalIds(owner));
}

function zoteroReferenceOpenTo(user: UserId): SQL {
  return inArray(zoteroReferences.goalId, openGoalIds(user));
}

function zoteroReferenceOwnedBy(owner: UserId): SQL {
  return inArray(zoteroReferences.goalId, ownedGoalIds(owner));
}

function zoteroConnectionOwnedBy(owner: UserId): SQL {
  return eq(zoteroConnections.userId, owner);
}

function zoteroAuthorizationOwnedBy(owner: UserId): SQL {
  return eq(zoteroAuthorizations.userId, owner);
}

/** Whether a task is in a list that the site shows. */
function isInShownList(): SQL {
  return inArray(
    tasks.passageId,
    new QueryBuilder()
      .select({ id: passages.id })
      .from(passages)
      .where(
        and(eq(passages.goalId, tasks.goalId), inArray(passages.type, [...LIST_PASSAGE_KINDS])),
      ),
  );
}

function taskOpenTo(user: UserId): SQL {
  return sql`(${inArray(tasks.goalId, openGoalIds(user))} and ${isInShownList()})`;
}

function tallyDayOpenTo(user: UserId): SQL {
  return inArray(tallyDays.goalId, openGoalIds(user));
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

function labelOpenTo(user: UserId): SQL {
  return inArray(goalLabels.goalId, openGoalIds(user));
}

function goalMemberOpenTo(user: UserId): SQL {
  return inArray(goalMembers.goalId, openGoalIds(user));
}

function goalInvitationOpenTo(user: UserId): SQL {
  return inArray(goalInvitations.goalId, openGoalIds(user));
}

function goalInvitationTo(invitee: UserId): SQL {
  return eq(goalInvitations.inviteeId, invitee);
}

function eventOwnedBy(owner: UserRef): SQL {
  return eq(events.userId, owner);
}

function checkOffInGoalOpenTo(user: UserId): SQL {
  return sql`(${eq(events.event, "checking-off")} and ${inArray(
    events.goalId,
    openGoalIds(user),
  )})`;
}

export type { UserRef };
export {
  checkOffInGoalOpenTo,
  eventOwnedBy,
  goalInvitationOpenTo,
  goalInvitationTo,
  goalMemberOpenTo,
  goalOpenTo,
  goalOwnedBy,
  goalPendingFor,
  isInShownList,
  isShownKind,
  labelOpenTo,
  ownedGoalIds,
  passageChangeOpenTo,
  passageOpenTo,
  passageOwnedBy,
  tallyDayOpenTo,
  taskOpenTo,
  zoteroAuthorizationOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOpenTo,
  zoteroPassageOwnedBy,
  zoteroReferenceOpenTo,
  zoteroReferenceOwnedBy,
};
