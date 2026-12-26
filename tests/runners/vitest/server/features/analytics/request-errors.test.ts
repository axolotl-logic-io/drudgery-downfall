import { notFound, redirect } from "next/navigation";
import { describe, expect, test } from "vitest";
import {
  namedError,
  newErrorName,
  savedErrors,
} from "#tests/runners/vitest/server/features/analytics/saved-errors-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { requestWithSession } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { onRequestError } from "@/instrumentation.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const SECRET = "marked-secret";

async function caught(
  error: unknown,
  headers: Readonly<Record<string, string>> = {},
): Promise<void> {
  await onRequestError(
    error,
    { path: `/grimoires/${SECRET}?q=${SECRET}`, method: "GET", headers },
    {
      routerKind: "App Router",
      routePath: "/grimoires/[grimoireId]",
      routeType: "render",
      renderSource: "react-server-components",
      revalidateReason: undefined,
    },
  );
}

function thrownBy(call: () => never): unknown {
  try {
    return call();
  } catch (error) {
    return error;
  }
}

describe(onRequestError, () => {
  test("saves the route pattern, the digest and the account", async () => {
    const { her } = await twoUsers();
    const name = newErrorName();
    const cookie =
      requestWithSession("https://site.test/").headers.get("cookie") ?? "";
    const error = Object.assign(namedError(name, `No "${SECRET}"`), {
      digest: "1234567890",
    });
    await caught(error, { cookie, "user-agent": "Firefox/150.0" });
    const rows = await savedErrors(name);

    expect(rows).toMatchObject([
      {
        group: { source: "server", operation: "render", message: "No [text]" },
        event: {
          userId: her.id,
          route: "/grimoires/[grimoireId]",
          digest: "1234567890",
          browser: "Firefox 150",
          device: "desktop",
        },
      },
    ]);
    expect(JSON.stringify(rows)).not.toContain(SECRET);
  });

  test("saves an error without an account when nobody is signed in", async () => {
    const name = newErrorName();
    await caught(namedError(name));

    await expect(savedErrors(name)).resolves.toMatchObject([
      { event: { userId: null } },
    ]);
  });

  test("skips an error that logFailure saved", async () => {
    spyOnErrorLog();
    const name = newErrorName();
    const error = namedError(name);
    logFailure("app-error", "unknown", "test", error);
    await caught(error);
    const wrapped: unknown = await withAppErrors("test", () =>
      Promise.reject(error),
    ).catch((error_: unknown) => error_);
    await caught(wrapped);

    await expect(savedErrors(name)).resolves.toHaveLength(1);
  });

  test("skips an AppError that left a cached read as a copy", async () => {
    const name = newErrorName();
    await caught(Object.assign(namedError(name), { digest: "not-found" }));

    await expect(savedErrors(name)).resolves.toStrictEqual([]);
  });

  test("skips the errors that Next throws for control flow", async () => {
    const names = [newErrorName(), newErrorName()];
    const thrown = [
      thrownBy(() => redirect("/login")),
      thrownBy(() => notFound()),
    ];
    for (const [index, error] of thrown.entries()) {
      expect(error).toBeInstanceOf(Error);

      Object.assign(error ?? {}, { name: names[index] });
    }
    await Promise.all(thrown.map((error) => caught(error)));

    expect(
      (await Promise.all(names.map((name) => savedErrors(name)))).flat(),
    ).toStrictEqual([]);
  });
});
