import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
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
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";

const CREATED_AT = new Date("2026-03-04T05:06:07.089Z");

describe("rows inside a row", () => {
  test("decode as an ordinary select decodes them", async () => {
    expect.hasAssertions();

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
    expect.hasAssertions();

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
    expect.hasAssertions();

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
