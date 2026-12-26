import { redirect } from "next/navigation";
import { describe, expect, test, vi } from "vitest";
import { answer } from "@/client/shared/answer.ts";

const FAILED = "The change wasn't saved.";

describe("what an action answers", () => {
  test("a redirect passes through, after onThrow runs", async () => {
    const onThrow = vi.fn<() => void>();
    await expect(
      answer(() => Promise.resolve(redirect("/login")), FAILED, onThrow),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(onThrow).toHaveBeenCalledTimes(1);
  });

  test("a dropped connection is a problem", async () => {
    await expect(
      answer(() => Promise.reject(new Error("dropped")), FAILED),
    ).resolves.toStrictEqual({ kind: "problem", text: FAILED });
  });

  test("a problem keeps its own text, or gets the failure's", async () => {
    await expect(
      answer(() => Promise.resolve({ kind: "problem", text: "Gone." }), FAILED),
    ).resolves.toStrictEqual({ kind: "problem", text: "Gone." });
    await expect(
      answer(() => Promise.resolve({ kind: "problem" }), FAILED),
    ).resolves.toStrictEqual({ kind: "problem", text: FAILED });
  });
});
