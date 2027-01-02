import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { GET } from "@/app/api/skirmishes/[code]/route.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { SkirmishCode } from "@/domain/features/skirmishes/skirmish.ts";
import { readSkirmishFor } from "@/server/features/skirmishes/skirmish-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishes } from "@/server/shared/db/tables/skirmishes.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import { skirmishDataPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import type { BattleLogLine, SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";

const STARTED = new Date("2026-06-08T08:00:00Z");
const HITS = 70;
const LAST_LINES = 50;

/** A fight with more lines in its log than someone without it gets. */
async function longFight(user: User): Promise<SkirmishCode> {
  const skirmishId = await seedFight(user, "hydra", STARTED);
  await getDb()
    .insert(events)
    .values(
      Array.from({ length: HITS }, (_, index) => {
        const at = new Date(STARTED.getTime() + (index + 1) * MS_PER_MINUTE);
        return {
          userId: user.id,
          event: "checking-off" as const,
          source: crypto.randomUUID(),
          gainedAt: at,
          recordedAt: at,
          skirmishId,
        };
      }),
    );
  const [fight] = await getDb()
    .select({ code: skirmishes.code })
    .from(skirmishes)
    .where(eq(skirmishes.id, skirmishId));
  requireTestCondition(fight !== undefined, "The fight was not stored");
  return fight.code;
}

async function pageLog(user: User, code: SkirmishCode): Promise<readonly BattleLogLine[]> {
  const found = await readSkirmishFor(user.id, code);
  requireTestCondition(found !== undefined, "The fight was not found");
  return found.view.log;
}

async function polledLog(code: SkirmishCode, path: string): Promise<readonly BattleLogLine[]> {
  const answer = await GET(new Request(new URL(path, "http://localhost")), {
    params: Promise.resolve({ code }),
  });
  const { log }: SkirmishView = await answer.json();
  return log;
}

test("the page of a fight has the whole log, and someone else's has its last lines", async () => {
  const user = await testUser();
  const code = await longFight(user);
  const whole = await pageLog(user, code);

  expect(whole[0]).toMatchObject({ kind: "began" });
  expect(whole.filter(({ kind }) => kind === "damage")).toHaveLength(HITS);
  await expect(pageLog(await testUser(), code)).resolves.toStrictEqual(whole.slice(-LAST_LINES));
});

test("an answer has the lines since the moment that the page asks for", async () => {
  const user = await testUser();
  const code = await longFight(user);
  const whole = await pageLog(user, code);
  const since = whole.at(-3)?.at;

  await expect(polledLog(code, skirmishDataPath(code, since))).resolves.toStrictEqual(
    whole.slice(-3),
  );
  await expect(polledLog(code, skirmishDataPath(code, 0))).resolves.toStrictEqual(whole);
});

test.for(["", "?since=", "?since=soon", "?since=-1", "?since=1.5", "?since=Infinity"])(
  "an answer to %j has the last lines",
  async (query) => {
    const user = await testUser();
    const code = await longFight(user);
    const whole = await pageLog(user, code);

    await expect(polledLog(code, `${skirmishDataPath(code)}${query}`)).resolves.toStrictEqual(
      whole.slice(-LAST_LINES),
    );
  },
);
