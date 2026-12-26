import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { describe, expect, test } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { SIGN_IN_PATH } from "@/shared/constants/routes.ts";

describe("the redirect check", () => {
  test("fails when the action resolves", async () => {
    await expect(
      expectRedirect(() => Promise.resolve(), SIGN_IN_PATH),
    ).rejects.toThrow("resolved");
  });

  test("fails when the action redirects elsewhere or throws another error", async () => {
    await expect(
      expectRedirect(() => redirect("/grimoires"), SIGN_IN_PATH),
    ).rejects.toThrow("not to /grimoires");
    await expect(
      expectRedirect(() => notFound(), SIGN_IN_PATH),
    ).rejects.toThrow("Expected a redirect");
  });
});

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
