import { describe, expect, test } from "vitest";
import { AppError, orOnAppError } from "@/shared/app-error.ts";

describe("work with a fallback", () => {
  test("gives its result", async () => {
    await expect(orOnAppError(() => Promise.resolve("done"), "failed")).resolves.toBe("done");
  });

  test("gives the fallback after an AppError", async () => {
    await expect(
      orOnAppError(() => Promise.reject(new AppError("database-unreachable")), "failed"),
    ).resolves.toBe("failed");
  });

  test("still fails with any other error", async () => {
    await expect(
      orOnAppError(() => Promise.reject(new TypeError("a mistake")), "failed"),
    ).rejects.toThrow("a mistake");
  });
});
