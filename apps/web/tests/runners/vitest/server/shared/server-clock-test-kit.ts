// The server tests' clock. Every run starts at the same instant, noon UTC on a
// Wednesday in the middle of a month, and time passes from there, so no run
// crosses midnight, a week or a month, whenever it starts. PostgreSQL's now()
// and statement_timestamp() tell this time, and so does Date.
import pg from "pg";
import { vi } from "vitest";

declare module "vitest" {
  interface ProvidedContext {
    // The milliseconds from the computer's time to the tests' time.
    testClockOffset: number;
  }
}

const TEST_CLOCK_START = new Date("2026-06-10T12:00:00Z");

// PostgreSQL finds a function in pg_catalog before one in public unless the
// search path says otherwise. The path holds only for connections made after
// this one. A column's default keeps the function it was made with, so each
// one is set again.
const START_DATABASE_CLOCK = `
DO $clock$
DECLARE
  behind interval := pg_catalog.now() - %start%::timestamptz;
  found record;
BEGIN
  EXECUTE format(
    'CREATE FUNCTION public.now() RETURNS timestamptz LANGUAGE sql STABLE PARALLEL SAFE RETURN pg_catalog.now() - %L::interval',
    behind
  );
  EXECUTE format(
    'CREATE FUNCTION public.statement_timestamp() RETURNS timestamptz LANGUAGE sql STABLE PARALLEL SAFE RETURN pg_catalog.statement_timestamp() - %L::interval',
    behind
  );
  FOR found IN
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_default = 'now()'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.%I ALTER COLUMN %I SET DEFAULT public.now()',
      found.table_name,
      found.column_name
    );
  END LOOP;
  EXECUTE format(
    'ALTER DATABASE %I SET search_path TO public, pg_catalog',
    current_database()
  );
END
$clock$`;

// Sets a freshly migrated database's clock, and gives the offset that sets
// this process's.
async function startTestClock(databaseUrl: string): Promise<number> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const startedAt = Date.now();
    await client.query(
      START_DATABASE_CLOCK.replace(
        "%start%",
        client.escapeLiteral(TEST_CLOCK_START.toISOString()),
      ),
    );
    return TEST_CLOCK_START.getTime() - startedAt;
  } finally {
    await client.end();
  }
}

// Has Date tell the tests' time in this test file.
function setTestClock(offset: number): void {
  const SystemDate = Date;
  function testNow(): number {
    return SystemDate.now() + offset;
  }
  vi.stubGlobal(
    "Date",
    new Proxy(SystemDate, {
      construct(
        target: DateConstructor,
        values: readonly unknown[],
        newTarget: Parameters<typeof Reflect.construct>[2],
      ): Date {
        if (values.length === 0) {
          return Reflect.construct(target, [testNow()], newTarget);
        }
        return Reflect.construct(target, values, newTarget);
      },
      get(target: DateConstructor, name: string | symbol): unknown {
        if (name === "now") {
          return testNow;
        }
        return Reflect.get(target, name);
      },
    }),
  );
}

export { setTestClock, startTestClock, TEST_CLOCK_START };
