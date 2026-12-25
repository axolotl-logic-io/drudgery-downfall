import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  orNull,
  readObject,
  readRows,
  readRowsSql,
  readStatement,
  readWhen,
} from "@/server/shared/db/read-rows.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const SAMPLE_ID = "123e4567-e89b-42d3-a456-426614174001";
const CREATED_AT = new Date("2026-03-04T05:06:07.089Z");

describe("rows inside a row", () => {
  // A value of each column type that the tables use, in Postgres's text form.
  test.for([
    [grimoires.id, SAMPLE_ID, SAMPLE_ID],
    [passages.name, "Attic", "Attic"],
    [essayWordChanges.wordsBefore, "0", 0],
    [essayWordChanges.endsChange, "true", true],
    [grimoires.createdAt, CREATED_AT.toISOString(), CREATED_AT],
    [tallyDays.localDate, "2026-03-04", "2026-03-04"],
    [users.homePins, '["vitals"]', ["vitals"]],
  ] as const)(
    "decode a column as a select does: %#",
    async ([column, text, value]) => {
      const field = sql`${text}::${sql.raw(column.getSQLType())}`.mapWith(
        column,
      );
      const [read] = await readStatement(
        getDb(),
        { plain: field, nested: readObject({ field }) },
        (columns) => sql`select ${columns}`,
      );

      expect(read).toStrictEqual({ plain: value, nested: { field: value } });
    },
  );

  test.for([
    [tallyDays.total, "123456789012.345678", "123456789012.345678"],
    [essayWordChanges.id, "9007199254740991", Number.MAX_SAFE_INTEGER],
  ] as const)(
    "take a long number only as text: %#",
    async ([column, text, value]) => {
      const field = sql`${text}::${sql.raw(column.getSQLType())}::text`.mapWith(
        column,
      );
      const [read] = await readStatement(
        getDb(),
        { nested: readObject({ field }) },
        (columns) => sql`select ${columns}`,
      );

      expect(read).toStrictEqual({ nested: { field: value } });
      expect(() => readObject({ column })).toThrow("Read column as text");
      expect(() =>
        readRows({ column }, (select) => select.from(column.table)),
      ).toThrow("Read column as text");
    },
  );

  test("decode as an ordinary select decodes them", async () => {
    const data = testData(await testUser());
    const grimoire = await data.grimoire("Cellar", CREATED_AT);
    const first = await data.task(grimoire, "Sweep", "weekly");
    const second = await data.task(grimoire, "Lock up");
    const inGrimoire = eq(tasks.grimoireId, grimoire.id);
    const plain = await getDb()
      .select(TASK_FIELDS)
      .from(tasks)
      .where(inGrimoire)
      .orderBy(tasks.position);

    const [read] = await getDb()
      .select({
        built: readRows(TASK_FIELDS, (select) =>
          select.from(tasks).where(inGrimoire).orderBy(tasks.position),
        ),
        written: readRowsSql(
          TASK_FIELDS,
          (columns) =>
            sql`select ${columns} from ${tasks} where ${inGrimoire} order by ${tasks.position}`,
        ),
      })
      .from(grimoires)
      .where(eq(grimoires.id, grimoire.id));

    expect(plain).toStrictEqual([first, second]);
    expect(read).toStrictEqual({ built: plain, written: plain });
  });

  test("decode at every depth, and are null where nothing was read", async () => {
    const data = testData(await testUser());
    const grimoire = await data.grimoire("Attic", CREATED_AT);
    const task = await data.task(grimoire, "Dust");
    const inPassage = eq(tasks.passageId, passages.id);
    const passage = readObject({
      type: passages.type,
      tasks: readRows(TASK_FIELDS, (select) =>
        select.from(tasks).where(inPassage),
      ),
      madeAt: grimoires.createdAt,
    });
    const fields = {
      ...PASSAGE_FIELDS,
      found: readWhen(sql`${passages.type} = 'task'`, passage),
      left: readWhen(sql`${passages.type} = 'essay'`, passage),
      noDate: orNull(sql`null::timestamptz`.mapWith(grimoires.createdAt)),
      date: orNull(grimoires.createdAt),
    } as const;

    const [row, ...others] = await readStatement(
      getDb(),
      fields,
      (columns) => sql`select ${columns} from ${passages}
        join ${grimoires} on ${grimoires.id} = ${passages.grimoireId}
        where exists (select from ${tasks} where ${inPassage} and ${tasks.id} = ${task.id})`,
    );

    expect(others).toStrictEqual([]);
    expect(row).toMatchObject({
      type: "task",
      found: { type: "task", tasks: [task], madeAt: CREATED_AT },
      left: null,
      noDate: null,
      date: CREATED_AT,
    });
  });

  test("are an empty list when the query finds none", async () => {
    const grimoire = await testData(await testUser()).grimoire();
    const none = readRows(TASK_FIELDS, (select) =>
      select.from(tasks).where(sql`false`),
    );

    await expect(
      getDb()
        .select({ none })
        .from(grimoires)
        .where(eq(grimoires.id, grimoire.id)),
    ).resolves.toStrictEqual([{ none: [] }]);
  });
});
