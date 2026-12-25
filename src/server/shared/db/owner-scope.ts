// Every query on a grimoire, on what it holds, or on a user's Zotero
// connection, events and invitations must filter through these predicates. A
// table without one here must compare its user_id with the acting user.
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
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import {
  zoteroAuthorizations,
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

function grimoireOwnedBy(owner: UserId): SQL {
  return eq(grimoires.userId, owner);
}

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

function openGrimoireIds(user: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(grimoireOpenTo(user))}`;
}

function ownedGrimoireIds(owner: UserId): SQL {
  return sql`${new QueryBuilder()
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(grimoireOwnedBy(owner))}`;
}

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

function passageOwnedBy(owner: UserId): SQL {
  return inArray(passages.grimoireId, ownedGrimoireIds(owner));
}

function zoteroPassageOpenTo(user: UserId): SQL {
  return inArray(zoteroPassages.grimoireId, openGrimoireIds(user));
}

function zoteroPassageOwnedBy(owner: UserId): SQL {
  return inArray(zoteroPassages.grimoireId, ownedGrimoireIds(owner));
}

function zoteroReferenceOpenTo(user: UserId): SQL {
  return inArray(zoteroReferences.grimoireId, openGrimoireIds(user));
}

function zoteroReferenceOwnedBy(owner: UserId): SQL {
  return inArray(zoteroReferences.grimoireId, ownedGrimoireIds(owner));
}

function zoteroConnectionOwnedBy(owner: UserId): SQL {
  return eq(zoteroConnections.userId, owner);
}

function zoteroAuthorizationOwnedBy(owner: UserId): SQL {
  return eq(zoteroAuthorizations.userId, owner);
}

function taskOpenTo(user: UserId): SQL {
  return inArray(tasks.grimoireId, openGrimoireIds(user));
}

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

function grimoireMemberOpenTo(user: UserId): SQL {
  return inArray(grimoireMembers.grimoireId, openGrimoireIds(user));
}

function grimoireInvitationOpenTo(user: UserId): SQL {
  return inArray(grimoireInvitations.grimoireId, openGrimoireIds(user));
}

function grimoireInvitationTo(invitee: UserId): SQL {
  return eq(grimoireInvitations.inviteeId, invitee);
}

function eventOwnedBy(owner: UserId): SQL {
  return eq(events.userId, owner);
}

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
  ownedGrimoireIds,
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
