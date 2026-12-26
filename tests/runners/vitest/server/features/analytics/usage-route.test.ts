import { eq } from "drizzle-orm";
import { describe, expect, test, vi } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { POST } from "@/app/api/analytics/route.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  actionEvents,
  pageSpeeds,
  pageViews,
} from "@/server/shared/db/tables/usage-events.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const PAGE_LOAD_ID = "0f3b8d0e-52a1-4a35-9d0c-4b1f2a6c7d88";
const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Mobile";
const HOME_VIEW = { msAgo: 0, item: { kind: "view", route: "/" } };
const SAME_SITE = { "sec-fetch-site": "same-origin", "user-agent": PHONE };

function send(
  body: unknown,
  headers: Record<string, string> = SAME_SITE,
): Promise<Response> {
  return POST(
    new Request("https://site.example.test/api/analytics", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function sendEntries(...entries: readonly unknown[]): Promise<Response> {
  return send({ pageLoadId: PAGE_LOAD_ID, entries });
}

function speed(metric: string, value: number): unknown {
  return { msAgo: 0, item: { kind: "speed", route: "/", metric, value } };
}

async function signedIn(): Promise<User> {
  const user = await testUser();
  await signIn(user);
  return user;
}

async function viewsOf(
  user: UserId,
): Promise<(typeof pageViews.$inferSelect)[]> {
  await afterTasksDone();
  return await getDb()
    .select()
    .from(pageViews)
    .where(eq(pageViews.userId, user))
    .orderBy(pageViews.at);
}

async function speedsOf(user: UserId): Promise<string[]> {
  await afterTasksDone();
  const rows = await getDb()
    .select()
    .from(pageSpeeds)
    .where(eq(pageSpeeds.userId, user));
  return rows.map(({ metric, value }) => `${metric} ${value}`).toSorted();
}

async function actionsOf(
  user: UserId,
): Promise<(typeof actionEvents.$inferSelect)[]> {
  await afterTasksDone();
  return await getDb()
    .select()
    .from(actionEvents)
    .where(eq(actionEvents.userId, user));
}

describe(POST, () => {
  test("saves a page view with the device, the time and the fight", async () => {
    const { her, herData } = await twoUsers();
    const { id: grimoireId } = await herData.grimoire();
    const fightId = await seedFight(her, GNOME.id, daysFromNow(0));
    const route = "/grimoires/[grimoireId]";
    const response = await sendEntries(
      { msAgo: 4000, item: { kind: "view", route: "/" } },
      { msAgo: 1000, item: { kind: "view", route, grimoireId } },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ recording: true });

    const [first, second, ...others] = await viewsOf(her.id);

    expect(others).toStrictEqual([]);
    expect(first).toMatchObject({
      route: "/",
      grimoireId: null,
      pageLoadId: PAGE_LOAD_ID,
      device: "phone",
    });
    expect(second).toMatchObject({
      route,
      grimoireId,
      fightId,
      monster: GNOME.id,
      monsterHealth: GNOME.hitPoints,
      fightState: "fighting",
    });
    expect(Number(second?.at) - Number(first?.at)).toBe(3000);
  });

  test("leaves out a grimoire that belongs to another account", async () => {
    const { her, otherData } = await twoUsers();
    const { id: grimoireId } = await otherData.grimoire();
    await sendEntries(
      { msAgo: 0, item: { kind: "view", route: "/", grimoireId } },
      {
        msAgo: 0,
        item: { kind: "action", action: "form.abandon", grimoireId },
      },
    );

    await expect(viewsOf(her.id)).resolves.toMatchObject([
      { route: "/", grimoireId: null },
    ]);
    await expect(actionsOf(her.id)).resolves.toMatchObject([
      { action: "form.abandon", grimoireId: null },
    ]);
  });

  test("saves an abandoned form as a browser action", async () => {
    const { her, herData } = await twoUsers();
    const { id: grimoireId } = await herData.grimoire();
    await sendEntries({
      msAgo: 0,
      item: { kind: "action", action: "quick-add.abandon", grimoireId },
    });

    await expect(actionsOf(her.id)).resolves.toMatchObject([
      {
        action: "quick-add.abandon",
        outcome: "abandoned",
        source: "browser",
        grimoireId,
        count: 1,
        durationMs: null,
      },
    ]);
  });

  test("keeps the last value of a repeated speed", async () => {
    const { id } = await signedIn();
    await sendEntries(speed("CLS", 0.1), speed("LCP", 900), speed("CLS", 0.2));

    await expect(speedsOf(id)).resolves.toStrictEqual(["CLS 0.2", "LCP 900"]);

    await sendEntries(speed("CLS", 0.3));

    await expect(speedsOf(id)).resolves.toStrictEqual(["CLS 0.3", "LCP 900"]);
  });

  test("saves nothing and says so when analytics is off", async () => {
    const { id } = await signedIn();
    await sendEntries(speed("CLS", 0.1));
    await afterTasksDone();
    await getDb()
      .update(users)
      .set({ isAnalyticsOn: false })
      .where(eq(users.id, id));
    const response = await sendEntries(HOME_VIEW, speed("CLS", 0.2));

    await expect(response.json()).resolves.toStrictEqual({ recording: false });
    await expect(viewsOf(id)).resolves.toStrictEqual([]);
    await expect(speedsOf(id)).resolves.toStrictEqual(["CLS 0.1"]);
  });

  test("saves nothing when analytics goes off before the save", async () => {
    const { id } = await signedIn();
    const holding = Promise.withResolvers<void>();
    const { transaction } = getDb();
    const spy = vi
      .spyOn(getDb(), "transaction")
      .mockImplementation(async (...args) => {
        await holding.promise;
        return await transaction.apply(getDb(), args);
      });
    const response = await sendEntries(HOME_VIEW, speed("CLS", 0.1), {
      msAgo: 0,
      item: { kind: "action", action: "form.abandon" },
    });
    await getDb()
      .update(users)
      .set({ isAnalyticsOn: false })
      .where(eq(users.id, id));
    holding.resolve();
    await afterTasksDone();
    const saves = spy.mock.calls.length;

    await expect(response.json()).resolves.toStrictEqual({ recording: true });
    expect(saves).toBe(3);
    await expect(viewsOf(id)).resolves.toStrictEqual([]);
    await expect(speedsOf(id)).resolves.toStrictEqual([]);
    await expect(actionsOf(id)).resolves.toStrictEqual([]);
  });

  test("refuses anyone who isn't signed in", async () => {
    const { id } = await signedIn();
    forgetSessionCookie();
    const response = await sendEntries(HOME_VIEW);

    expect(response.status).toBe(401);
    await expect(viewsOf(id)).resolves.toStrictEqual([]);
  });

  test.each([
    ["another site", { "sec-fetch-site": "cross-site" }],
    ["a sibling site", { "sec-fetch-site": "same-site" }],
    ["a sender that doesn't say", {}],
  ])("refuses a request from %s", async (_name, headers) => {
    const { id } = await signedIn();
    const body = { pageLoadId: PAGE_LOAD_ID, entries: [HOME_VIEW] };
    const response = await send(body, headers);

    expect(response.status).toBe(403);
    await expect(viewsOf(id)).resolves.toStrictEqual([]);
  });

  test("refuses a body that is too large", async () => {
    await signedIn();
    const response = await send(" ".repeat(20_000));

    expect(response.status).toBe(413);
  });

  test("refuses an account that sends too much", async () => {
    const { id } = await signedIn();
    vi.spyOn(getDb(), "execute").mockResolvedValueOnce({
      rows: [{ count: 601 }],
    });
    const response = await sendEntries(HOME_VIEW);

    expect(response.status).toBe(429);
    await expect(viewsOf(id)).resolves.toStrictEqual([]);
  });

  test("prints a failed check and gives no details", async () => {
    await signedIn();
    const print = vi.spyOn(console, "error").mockReturnValue();
    vi.spyOn(getDb(), "execute").mockRejectedValueOnce(new Error("down"));
    const response = await sendEntries(HOME_VIEW);

    expect(response.status).toBe(503);
    await expect(response.text()).resolves.toBe("");
    expect(print).toHaveBeenCalledWith(
      "[tracking-error] unchecked in admitUsage",
      expect.any(String),
    );
  });

  test.each([
    ["text that isn't JSON", "{"],
    ["no entries", { pageLoadId: PAGE_LOAD_ID, entries: [] }],
    ["a page load that isn't an ID", { pageLoadId: "1", entries: [HOME_VIEW] }],
    [
      "too many entries",
      {
        pageLoadId: PAGE_LOAD_ID,
        entries: Array.from({ length: 51 }, () => HOME_VIEW),
      },
    ],
    [
      "an account",
      {
        pageLoadId: PAGE_LOAD_ID,
        userId: crypto.randomUUID(),
        entries: [HOME_VIEW],
      },
    ],
  ])("refuses %s", async (_name, body) => {
    const { id } = await signedIn();
    const response = await send(body);

    expect(response.status).toBe(400);
    await expect(viewsOf(id)).resolves.toStrictEqual([]);
  });

  test.each([
    ["a path", { kind: "view", route: "/grimoires/1234" }],
    ["a page title", { kind: "view", route: "/", title: "Home" }],
    ["an unknown kind", { kind: "click" }],
    ["a server action", { kind: "action", action: "task.add" }],
    ["typed text", { kind: "action", action: "form.abandon", text: "Wash" }],
    [
      "an unknown metric",
      { kind: "speed", route: "/", metric: "FID", value: 1 },
    ],
    ["a huge speed", { kind: "speed", route: "/", metric: "LCP", value: 1e9 }],
  ])("refuses an entry with %s", async (_name, item) => {
    const { id } = await signedIn();
    const response = await sendEntries(HOME_VIEW, { msAgo: 0, item });

    expect(response.status).toBe(400);
    await expect(viewsOf(id)).resolves.toStrictEqual([]);
  });

  test("refuses a time in the future or long ago", async () => {
    await signedIn();
    for (const msAgo of [-1, 60_001]) {
      // biome-ignore lint/performance/noAwaitInLoops: Each request stands alone.
      const response = await sendEntries({ ...HOME_VIEW, msAgo });

      expect(response.status).toBe(400);
    }
  });
});
