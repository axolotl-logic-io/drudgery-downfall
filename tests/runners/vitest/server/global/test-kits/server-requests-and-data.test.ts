import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { describe, expect, test } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { listGrimoires } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import {
  expectNotFound,
  expectRedirect,
} from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import {
  forgetSessionCookie,
  lapsed,
  requestWithSession,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import {
  deleteTestUsers,
  findUserByEmail,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { auth } from "@/server/features/accounts/better-auth.ts";
import {
  currentUser,
  requireUser,
} from "@/server/features/accounts/current-user.ts";
import { SESSION_COOKIE_NAME } from "@/server/features/accounts/session-cookie.ts";
import { newSessionCookie } from "@/server/features/accounts/sessions.ts";

describe("a server test's session", () => {
  test("starts signed out", async () => {
    await expect(currentUser()).resolves.toBeUndefined();
  });

  test("is the test user's once signed in, until signed out", async () => {
    const user = await testUser();

    await signIn(user);

    expect((await currentUser())?.id).toBe(user.id);

    forgetSessionCookie();

    await expect(currentUser()).resolves.toBeUndefined();
  });

  test("sends a lapsed session to sign in", async () => {
    await lapsed(await testUser());

    await expect(
      expectRedirect(() => requireUser(), SIGN_IN_PATH),
    ).resolves.toBeUndefined();
  });

  test("reads what code sets and deletes through cookies()", async () => {
    const user = await testUser();

    const cookie = await newSessionCookie(user.id);
    requireTestCondition(cookie !== undefined, "Missing session");
    (await cookies()).set(cookie);

    expect((await currentUser())?.id).toBe(user.id);

    (await cookies()).delete(SESSION_COOKIE_NAME);

    await expect(currentUser()).resolves.toBeUndefined();
  });
});

describe("a server test's request", () => {
  test("carries the session to a route handler", async () => {
    const user = await testUser();
    await signIn(user);

    const request = requestWithSession("http://localhost/api/appearance", {
      method: "POST",
      headers: { "content-type": "application/json" },
    });
    const session = await (await auth()).api.getSession({
      headers: request.headers,
    });

    expect(request.method).toBe("POST");
    expect(request.headers.get("content-type")).toBe("application/json");
    expect(session?.user.id).toBe(user.id);
  });

  test("carries no cookie when signed out", () => {
    expect(
      requestWithSession("http://localhost/api/appearance").headers.get(
        "cookie",
      ),
    ).toBeNull();
  });
});

describe("the navigation checks", () => {
  test("pass when the action redirects or is not found", async () => {
    await expect(
      expectRedirect(() => redirect(SIGN_IN_PATH), SIGN_IN_PATH),
    ).resolves.toBeUndefined();
    await expect(
      expectNotFound(async () => notFound()),
    ).resolves.toBeUndefined();
  });

  test("fail when the action resolves", async () => {
    await expect(
      expectRedirect(() => Promise.resolve(), SIGN_IN_PATH),
    ).rejects.toThrow("resolved");
    await expect(expectNotFound(() => Promise.resolve())).rejects.toThrow(
      "resolved",
    );
  });

  test("fail when the action redirects elsewhere or throws another error", async () => {
    await expect(
      expectRedirect(() => redirect("/grimoires"), SIGN_IN_PATH),
    ).rejects.toThrow("not to /grimoires");
    await expect(
      expectRedirect(() => notFound(), SIGN_IN_PATH),
    ).rejects.toThrow("Expected a redirect");
    await expect(expectNotFound(() => redirect(SIGN_IN_PATH))).rejects.toThrow(
      "not found",
    );
  });
});

// Starts, through after(), a task that starts another, each recording its
// name in done, and a task that fails.
function startAfterTasks(done: string[]): void {
  after(async () => {
    await Promise.resolve();
    done.push("task");
    after(() => {
      done.push("nested task");
    });
  });
  after(Promise.reject(new Error("A failed task")));
}

describe("a server test's after() tasks", () => {
  test("run, and afterTasksDone waits for them and the tasks they start", async () => {
    const done: string[] = [];

    startAfterTasks(done);
    await afterTasksDone();

    expect(done).toStrictEqual(["task", "nested task"]);
  });
});

describe("a server test's grimoires", () => {
  test("sort by creation time even when inserted in the opposite order", async () => {
    const owner = await testUser();
    const data = testData(owner);
    const newerDate = daysFromNow(-1);
    const olderDate = daysFromNow(-2);
    // Insert the newer grimoire first: insertion order cannot prove chronology.
    const newer = await data.grimoire("Newer grimoire", newerDate);
    const older = await data.grimoire("Older grimoire", olderDate);
    const otherOwner = await testUser();
    await testData(otherOwner).grimoire("Foreign grimoire", newerDate);

    expect(newer.createdAt).toStrictEqual(newerDate);
    expect(older.createdAt).toStrictEqual(olderDate);
    await expect(listGrimoires(owner.id)).resolves.toStrictEqual([
      newer,
      older,
    ]);
  });
});

describe("a server test's users", () => {
  test("are deleted with everything they own", async () => {
    const user = await testUser();
    await testData(user).grimoire();

    await expect(listGrimoires(user.id)).resolves.toHaveLength(1);

    await deleteTestUsers();

    await expect(findUserByEmail(user.email)).resolves.toBeUndefined();
    await expect(listGrimoires(user.id)).resolves.toStrictEqual([]);
  });
});
