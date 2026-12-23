import { describe, expect, test } from "vitest";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";
import { matching } from "../../support/matchers.mts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { DEV_SERVER_TEST_TIMEOUT_MS } from "../../support/test-timeouts.mts";
import { withDevelopmentServer } from "./dev-server-test-kit.ts";

const VALIDATION_END = /<VALIDATION_MESSAGE>.*"type":"validation_end"/u;
const HIGHLIGHTED_FOX = /<mark(?: [^>]*)?>fox<\/mark>/u;
const URL_DATA_ERROR = "Next.js encountered URL data";
const RUNTIME_DATA_ERROR = "Next.js encountered runtime data";

interface PageResponse {
  readonly path: string;
  readonly ok: boolean;
  readonly html: string;
}

describe("dev server instant validation", () => {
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
