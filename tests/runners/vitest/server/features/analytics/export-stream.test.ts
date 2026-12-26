import { afterEach, describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import type { Parts } from "@/server/features/analytics/export-parts.ts";
import {
  exportStream,
  TIME_LIMIT_MS,
} from "@/server/features/analytics/export-stream.ts";

async function* partsOf(texts: readonly string[], onEnd: () => void): Parts {
  try {
    yield* texts;
  } finally {
    onEnd();
  }
}

describe(exportStream, () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("sends every part, then ends", async () => {
    const onEnd = vi.fn<() => void>();

    const text = await new Response(
      exportStream(partsOf(["one, ", "two ", "é"], onEnd)),
    ).text();

    expect(text).toBe("one, two é");
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  test("stops with an error, and ends the parts, when it takes too long", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    spyOnErrorLog();
    const onEnd = vi.fn<() => void>();
    const reader = exportStream(partsOf(["one", "two"], onEnd)).getReader();
    await reader.read();

    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS);

    await expect(reader.read()).rejects.toThrow("unknown");
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
