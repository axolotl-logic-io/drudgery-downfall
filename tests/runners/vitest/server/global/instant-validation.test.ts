import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { withDevelopmentServer } from "#tests/runners/vitest/shared/dev-server-test-kit.ts";
import { matching } from "#tests/runners/vitest/shared/matchers.mts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { DEV_SERVER_TEST_TIMEOUT_MS } from "#tests/shared/test-timeouts.mts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";

const VALIDATION_END = /<VALIDATION_MESSAGE>.*"type":"validation_end"/u;
const HIGHLIGHTED_FOX = /<mark(?: [^>]*)?>fox<\/mark>/u;
const URL_DATA_ERROR = "Next.js encountered URL data";
// The development server is a process of its own and keeps the computer's
// time, not the tests', so its session must last at any time.
const NEVER = new Date("9999-01-01T00:00:00Z");
const RUNTIME_DATA_ERROR = "Next.js encountered runtime data";

interface PageResponse {
  readonly path: string;
  readonly ok: boolean;
  readonly html: string;
}

describe("next dev's instant validation", () => {
  test("renders signed-in pages without instant navigation errors", {
    timeout: DEV_SERVER_TEST_TIMEOUT_MS,
  }, async ({ signal }) => {
    const account = await testUser();
    const data = testData(account);
    const grimoire = await data.grimoire("Open the den");
    await data.task(grimoire, "Feed the fox");
    const pages = [
      { path: "/", content: HEALTH_COPY.heading },
      { path: `/grimoires/${grimoire.id}`, content: grimoire.name },
      { path: "/grimoires", content: grimoire.name },
      { path: "/grimoires?q=fox", content: HIGHLIGHTED_FOX },
      { path: "/badlands", content: FIGHTS_COPY.badlands },
    ];
    const session = await newSessionCookie(account.id);
    requireTestCondition(session !== undefined, "Missing session");
    await getDb()
      .update(sessions)
      .set({ expiresAt: NEVER })
      .where(eq(sessions.userId, account.id));

    const { result, stdout, stderr } = await withDevelopmentServer(
      { hostname: "localhost", signal, logValidation: true },
      async (origin, waitForLogLine): Promise<readonly PageResponse[]> =>
        await pages.reduce(async (previous, { path }) => {
          const responses = await previous;
          // Next validates after the response ends. Observe one request at a
          // time.
          const validated = waitForLogLine(
            (line) => VALIDATION_END.test(line) && line.includes(`${path}"`),
          );
          const response = await fetch(new URL(path, origin), {
            headers: { cookie: `${session.name}=${session.value}` },
            redirect: "manual",
            signal,
          });

          const html = await response.text();
          if (response.ok) {
            await validated;
          }
          return [...responses, { path, ok: response.ok, html }];
        }, Promise.resolve<readonly PageResponse[]>([])),
    );

    expect(result).toStrictEqual(
      pages.map(({ path, content }) => ({
        path,
        ok: true,
        html: matching.stringMatching(content),
      })),
    );
    expect(stdout + stderr).not.toContain(URL_DATA_ERROR);
    expect(stdout + stderr).not.toContain(RUNTIME_DATA_ERROR);
  });
});
