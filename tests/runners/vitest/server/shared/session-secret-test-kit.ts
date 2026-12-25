import { vi } from "vitest";
import { readSessionSecret } from "@/server/shared/env.ts";

export async function withOtherSessionSecret<T>(
  run: () => Promise<T>,
): Promise<T> {
  const own = readSessionSecret();
  vi.stubEnv("SESSION_SECRET", "another-session-secret-for-this-test");
  try {
    return await run();
  } finally {
    vi.stubEnv("SESSION_SECRET", own);
  }
}
