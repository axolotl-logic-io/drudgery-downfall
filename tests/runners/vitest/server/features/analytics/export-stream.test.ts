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
    const onPartsEnd = vi.fn<() => void>();
    const onEnd = vi.fn<() => void>();

    const text = await new Response(
      exportStream(partsOf(["one, ", "two ", "é"], onPartsEnd), onEnd),
    ).text();

    expect(text).toBe("one, two é");
    expect(onPartsEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  test("stops with an error, and ends the parts, when it takes too long", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    spyOnErrorLog();
    const onPartsEnd = vi.fn<() => void>();
    const onEnd = vi.fn<() => void>();
    const parts = partsOf(["one", "two"], onPartsEnd);
    const reader = exportStream(parts, onEnd).getReader();
    await reader.read();

    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS);

    await expect(reader.read()).rejects.toThrow("unknown");
    expect(onPartsEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
