import { NextRequest } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { proxy } from "@/proxy.ts";

describe("signed-out visits to Home and Quests", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test.each(["/", "/grimoires"])(
    "%s still requires sign-in before reading quests",
    (path) => {
      vi.stubEnv("SESSION_SECRET", "landing-test-session-secret");
      const response = proxy(new NextRequest(`http://localhost${path}`));

      expect(response.headers.get("location")).toBe("http://localhost/login");
    },
  );
});
