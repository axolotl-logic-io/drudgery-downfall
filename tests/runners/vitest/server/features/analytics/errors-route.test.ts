import { describe, expect, test, vi } from "vitest";
import {
  newErrorName,
  savedErrors,
} from "#tests/runners/vitest/server/features/analytics/saved-errors-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { requestWithSession } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { POST } from "@/app/api/errors/route.ts";
import { getDb } from "@/server/shared/db/client.ts";

const SECRET = "marked-secret";
const PHONE =
  "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/145.0.0.0 Mobile Safari/537.36";

function oneError(
  name: string,
  more: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    name,
    message: `Can't save "${SECRET}"`,
    stack: `Error: Can't save "${SECRET}"\n    at save (https://site.test/?q=${SECRET}:1:2)`,
    route: "/grimoires",
    pageLoadId: crypto.randomUUID(),
    breadcrumbs: [
      { kind: "page", at: "2026-11-03T12:00:00Z", route: "/", title: SECRET },
    ],
    ...more,
  };
}

async function send(
  body: unknown,
  headers: Readonly<Record<string, string>> = {},
): Promise<number> {
  const response = await POST(
    requestWithSession("https://site.test/api/errors", {
      method: "POST",
      headers: {
        "sec-fetch-site": "same-origin",
        "user-agent": PHONE,
        "x-forwarded-for": `2001:db8:${newErrorName().slice(0, 4)}::1`,
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

  if ((await response.text()) !== "") {
    throw new Error("The answer should be empty");
  }
  return response.status;
}

describe(POST, () => {
  test("saves an error with the session's account, not the body's", async () => {
    const { her, herData, other } = await twoUsers();
    const { id: grimoireId } = await herData.grimoire();
    const name = newErrorName();
    const pageLoadId = crypto.randomUUID();
    const error = oneError(name, {
      grimoireId,
      pageLoadId,
      userId: other.id,
    });

    await expect(send({ errors: [error] })).resolves.toBe(204);

    const rows = await savedErrors(name);

    expect(rows).toMatchObject([
      {
        group: { source: "browser", message: "Can't save [text]" },
        event: {
          userId: her.id,
          grimoireId,
          pageLoadId,
          route: "/grimoires",
          browser: "Chrome 145",
          device: "phone",
          stack: "at save (/:1:2)",
          breadcrumbs: [
            { kind: "page", at: "2026-11-03T12:00:00Z", route: "/" },
          ],
        },
      },
    ]);
    expect(JSON.stringify(rows)).not.toContain(SECRET);
  });

  test("saves an error from someone who isn't signed in", async () => {
    const name = newErrorName();

    await expect(send({ errors: [oneError(name)] })).resolves.toBe(204);
    await expect(savedErrors(name)).resolves.toMatchObject([
      { event: { userId: null } },
    ]);
  });

  test.for(["cross-site", "same-site", "none", ""])(
    "refuses a request that the browser calls %o",
    async (site) => {
      const name = newErrorName();

      await expect(
        send({ errors: [oneError(name)] }, { "sec-fetch-site": site }),
      ).resolves.toBe(403);
      await expect(savedErrors(name)).resolves.toStrictEqual([]);
    },
  );

  test("refuses a body that isn't a report, or is too large", async () => {
    const name = newErrorName();

    await expect(send("{")).resolves.toBe(400);
    await expect(send({ errors: [] })).resolves.toBe(400);
    await expect(
      send({ errors: [oneError(name, { route: `/${SECRET}` })] }),
    ).resolves.toBe(400);
    await expect(
      send({ errors: [oneError(name)], more: "x".repeat(131_072) }),
    ).resolves.toBe(413);
    await expect(savedErrors(name)).resolves.toStrictEqual([]);
  });

  test("refuses requests past the limit", async () => {
    await twoUsers();
    const answers: number[] = [];
    for (let sent = 0; sent < 61; sent += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: The last request must be the one over the limit.
      answers.push(await send("{"));
    }

    expect(answers.slice(-2)).toStrictEqual([400, 429]);
  });

  test("answers quietly when the database fails", async () => {
    const print = spyOnErrorLog();
    const name = newErrorName();
    vi.spyOn(getDb(), "execute").mockRejectedValue(
      Object.assign(new Error("connect"), { code: "ECONNREFUSED" }),
    );

    await expect(send({ errors: [oneError(name)] })).resolves.toBe(204);
    await expect(savedErrors(name)).resolves.toStrictEqual([]);
    expect(print).toHaveBeenCalledWith(
      "[app-error] database-unreachable in countTrackingRequest",
      expect.any(String),
    );
  });
});
