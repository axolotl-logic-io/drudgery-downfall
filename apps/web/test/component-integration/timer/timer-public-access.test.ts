// The Timer opened without a session: the proxy lets its setup and every
// timer link through, and still sends other signed-out pages to sign in.
import { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { proxy } from "@/proxy.ts";

const SITE = "http://localhost:3494";

// The proxy's answer to a signed-out request for path.
function signedOut(path: string): Response {
  return proxy(new NextRequest(`${SITE}${path}`));
}

describe("timer public access", () => {
  describe("pages opened while signed out", () => {
    test.each([
      "/timer",
      "/timer/25/15/1763197200000",
      "/timer/50/10/0",
      "/timer/25/16/0",
      "/timer/50",
      "/timer/50/10",
      "/timer/50/10/0/extra",
    ])("a signed-out visitor opens %s without signing in", (path) => {
      const response = signedOut(path);

      expect(response.status).toBe(HTTP_STATUS.ok);
      expect(response.headers.get("location")).toBeNull();
    });

    test("other signed-out pages still lead to sign-in", () => {
      const response = signedOut("/grimoires");

      expect(response.headers.get("location")).toBe(
        `${SITE}/login?next=%2Fgrimoires`,
      );
      expect(signedOut("/timers").headers.get("location")).toBe(
        `${SITE}/login?next=%2Ftimers`,
      );
    });
  });
});
