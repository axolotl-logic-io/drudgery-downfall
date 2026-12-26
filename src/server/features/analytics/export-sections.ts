import { eq, getTableColumns, type SQL } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { type Fields, selectNamed } from "@/server/shared/db/read-rows.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageSpeeds,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";
import { usageTotals } from "@/server/shared/db/tables/usage-totals.ts";
import { users } from "@/server/shared/db/tables/users.ts";

type ExportOwner = UserId | "everyone";

interface ExportSection {
  readonly name: string;
  readonly fields: Fields;
  readonly rows: SQL;
}

// A combine key only joins repeated records. The file gives a person's account
// ID once, and in everyone's file each row starts with it.
const {
  userId: _actor,
  combineKey: _combineKey,
  ...ACTION_FIELDS
} = getTableColumns(actionEvents);
const { userId: _viewer, ...VIEW_FIELDS } = getTableColumns(pageViews);
const { userId: _visitor, ...SPEED_FIELDS } = getTableColumns(pageSpeeds);
const { userId: _reporter, ...EVENT_FIELDS } = getTableColumns(errorEvents);

const ERROR_FIELDS = {
  ...EVENT_FIELDS,
  source: errorGroups.source,
  name: errorGroups.name,
  operation: errorGroups.operation,
  message: errorGroups.message,
} as const;

// Many people can share a group, so only admins see its times.
const GROUP_TIMES = {
  groupFirstSeenAt: errorGroups.firstSeenAt,
  groupLastSeenAt: errorGroups.lastSeenAt,
} as const;

const TOTAL_FIELDS = getTableColumns(usageTotals);

type OwnedTable =
  | typeof actionEvents
  | typeof errorEvents
  | typeof pageSpeeds
  | typeof pageViews;

function fieldsFor(
  owner: ExportOwner,
  table: OwnedTable,
  fields: Fields,
): Fields {
  return owner === "everyone"
    ? {
        userId: table.userId,
        isTestAccount: users.isTestAccount,
        ...fields,
      }
    : fields;
}

function isOwnedBy(owner: ExportOwner, table: OwnedTable): SQL | undefined {
  return owner === "everyone" ? undefined : eq(table.userId, owner);
}

function usageSection(
  owner: ExportOwner,
  name: string,
  table: Exclude<OwnedTable, typeof errorEvents>,
  ownFields: Fields,
): ExportSection {
  const fields = fieldsFor(owner, table, ownFields);
  const rows = selectNamed(fields)
    .from(table)
    .innerJoin(users, eq(users.id, table.userId))
    .where(isOwnedBy(owner, table))
    .orderBy(table.at, table.id)
    .getSQL();
  return { name, fields, rows };
}

function errorSection(owner: ExportOwner): ExportSection {
  const fields = fieldsFor(
    owner,
    errorEvents,
    owner === "everyone" ? { ...ERROR_FIELDS, ...GROUP_TIMES } : ERROR_FIELDS,
  );
  const rows = selectNamed(fields)
    .from(errorEvents)
    .innerJoin(errorGroups, eq(errorGroups.id, errorEvents.groupId))
    .leftJoin(users, eq(users.id, errorEvents.userId))
    .where(isOwnedBy(owner, errorEvents))
    .orderBy(errorEvents.at, errorEvents.id)
    .getSQL();
  return { name: "errors", fields, rows };
}

function totalSection(): ExportSection {
  const rows = selectNamed(TOTAL_FIELDS)
    .from(usageTotals)
    .orderBy(usageTotals.startsOn, usageTotals.id)
    .getSQL();
  return { name: "totals", fields: TOTAL_FIELDS, rows };
}

function exportSections(owner: ExportOwner): readonly ExportSection[] {
  const sections = [
    usageSection(owner, "actions", actionEvents, ACTION_FIELDS),
    usageSection(owner, "pageViews", pageViews, VIEW_FIELDS),
    usageSection(owner, "pageSpeeds", pageSpeeds, SPEED_FIELDS),
    errorSection(owner),
  ];
  return owner === "everyone" ? [...sections, totalSection()] : sections;
}

export type { ExportOwner, ExportSection };
export { exportSections };
