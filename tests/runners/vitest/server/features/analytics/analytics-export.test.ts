import { getTableColumns, type Table } from "drizzle-orm";
import { afterEach, describe, expect, test } from "vitest";
import {
  askForExport,
  bodyOf,
  connectionsInUse,
  EXPORT_FILE,
  type ExportFile,
  readExport,
  readRest,
} from "#tests/runners/vitest/server/shared/analytics-export-test-kit.ts";
import {
  deleteErrorGroups,
  ERROR_DETAILS,
  saveAnalyticsRows,
  saveError,
  saveErrorGroup,
} from "#tests/runners/vitest/server/shared/analytics-rows-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import {
  failStatements,
  statementsOf,
} from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { EXPORT_ENDING } from "@/constants/features/analytics/export-file.ts";
import { PAGE_ROWS } from "@/server/features/analytics/export-parts.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";
import {
  actionEvents,
  pageSpeeds,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";

const ERROR_ROWS = /^declare .*"error_events"/su;
const SECTIONS = ["actions", "pageViews", "pageSpeeds", "errors"] as const;

function columnsOf(table: Table, ...leftOut: readonly string[]): Set<string> {
  return new Set(Object.keys(getTableColumns(table))).difference(
    new Set(leftOut),
  );
}

function fieldsOf(rows: ExportFile["actions"]): Set<string> {
  return new Set(Object.keys(rows[0] ?? {}));
}

describe("the export of a person's own records", () => {
  afterEach(deleteErrorGroups);

  test("holds their rows from every table and no one else's", async () => {
    const { her, other } = await twoUsers();
    const group = await saveErrorGroup();
    await saveAnalyticsRows(her.id, group);
    await saveAnalyticsRows(other.id, group);
    await saveError(group, undefined);

    const file = await readExport();

    expect(file.accountId).toBe(her.id);
    expect(SECTIONS.map((name) => file[name].length)).toStrictEqual([
      1, 1, 1, 1,
    ]);
    expect(file.totals).toBeUndefined();
    expect(JSON.stringify(file)).not.toContain(other.id);
    expect(file.actions[0]).toMatchObject({
      action: "task.check-off",
      outcome: "saved",
      durationMs: 41,
      monster: "gnome",
      monsterHealth: 12.5,
      reason: null,
    });
    expect(file.pageViews[0]).toMatchObject({ route: "/settings" });
    expect(file.pageSpeeds[0]).toMatchObject({ metric: "LCP", value: 1234.5 });
    expect(file.errors[0]).toMatchObject({
      ...ERROR_DETAILS,
      groupId: group,
      name: "DrizzleQueryError",
      operation: "readHome",
      message: "Failed query",
    });
  });

  test("holds every column but the ones that mean nothing to them or tell about others, and explains each", async () => {
    const { her } = await twoUsers();
    await saveAnalyticsRows(her.id, await saveErrorGroup());

    const file = await readExport();

    expect(fieldsOf(file.actions)).toStrictEqual(
      columnsOf(actionEvents, "userId", "combineKey"),
    );
    expect(fieldsOf(file.pageViews)).toStrictEqual(
      columnsOf(pageViews, "userId"),
    );
    expect(fieldsOf(file.pageSpeeds)).toStrictEqual(
      columnsOf(pageSpeeds, "userId"),
    );
    expect(fieldsOf(file.errors)).toStrictEqual(
      columnsOf(errorEvents, "userId").union(
        columnsOf(
          errorGroups,
          "id",
          "fingerprint",
          "firstSeenAt",
          "lastSeenAt",
        ),
      ),
    );

    const explained = Object.keys(file.explanation.fields);

    expect(explained).toStrictEqual(
      expect.arrayContaining(
        SECTIONS.flatMap((name) => [...fieldsOf(file[name])]),
      ),
    );
  });

  test("ignores a request for another account's records", async () => {
    const { her, other } = await twoUsers();
    const group = await saveErrorGroup();
    await saveAnalyticsRows(other.id, group);

    const file = await readExport(`?users=${other.id}&accountId=${other.id}`);

    expect(file.accountId).toBe(her.id);
    expect(SECTIONS.flatMap((name) => file[name])).toStrictEqual([]);
  });

  test("reads many rows in pages, each row once, from one moment", async () => {
    const { her } = await twoUsers();
    const at = new Date("2026-06-01T10:00:00Z");
    const row = {
      at,
      userId: her.id,
      pageLoadId: crypto.randomUUID(),
      route: "/home",
      device: "desktop",
    };
    const saved = await getDb()
      .insert(pageViews)
      .values(Array.from({ length: PAGE_ROWS * 2 + 1 }, () => row))
      .returning({ id: pageViews.id });
    let file: ExportFile | undefined;
    const statements = await statementsOf(async () => {
      file = await readExport();
    });

    expect(file?.pageViews).toHaveLength(saved.length);
    expect(new Set(file?.pageViews.map(({ id }) => id))).toStrictEqual(
      new Set(saved.map(({ id }) => id)),
    );
    // Three tables without rows, and three pages and the end of this one.
    expect(statements.filter((text) => text.startsWith("fetch"))).toHaveLength(
      7,
    );
  });

  test("leaves out a row that is saved while the file is being made", async () => {
    const { her } = await twoUsers();
    const reader = bodyOf(await askForExport()).getReader();
    const parts: string[] = [];
    function keep(text: string): void {
      parts.push(text);
    }
    keep(Buffer.from((await reader.read()).value ?? []).toString("utf8"));
    keep(Buffer.from((await reader.read()).value ?? []).toString("utf8"));
    await saveAnalyticsRows(her.id, await saveErrorGroup());
    await readRest(reader, keep);

    const file = EXPORT_FILE.parse(JSON.parse(parts.join("")));

    expect(SECTIONS.flatMap((name) => file[name])).toStrictEqual([]);
    await expect(readExport()).resolves.toMatchObject({
      pageViews: [{ route: "/settings" }],
    });
  });

  test("stops without the ending when a table can't be read, and gives the connection back", async () => {
    const { her } = await twoUsers();
    await saveAnalyticsRows(her.id, await saveErrorGroup());
    const log = spyOnErrorLog();
    const failing = failStatements(ERROR_ROWS);
    const reader = bodyOf(await askForExport()).getReader();
    const parts: string[] = [];

    await expect(
      readRest(reader, (text) => {
        parts.push(text);
      }),
    ).rejects.toThrow("database-unreachable");
    expect(parts.join("")).toContain("task.check-off");
    expect(parts.join("")).not.toContain(EXPORT_ENDING);
    expect(connectionsInUse()).toBe(0);
    expect(JSON.stringify(log.mock.calls)).not.toContain(her.id);
    failing.mockRestore();
  });

  test("gives the connection back when the person cancels", async () => {
    const { her } = await twoUsers();
    await saveAnalyticsRows(her.id, await saveErrorGroup());
    const reader = bodyOf(await askForExport()).getReader();
    await reader.read();

    expect(connectionsInUse()).toBe(1);

    await reader.cancel();

    expect(connectionsInUse()).toBe(0);
  });
});
