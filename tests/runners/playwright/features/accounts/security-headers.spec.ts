import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";

test.describe("the sign-in pages' response headers", () => {
  test("keep the pages out of frames, and links out of referrers", async ({
    request,
  }) => {
    const [signIn, link] = await Promise.all([
      request.get(SIGN_IN_PATH),
      request.get("/login/link"),
    ]);
    const {
      "content-security-policy": policy,
      "x-frame-options": framing,
      "x-content-type-options": contentType,
      "referrer-policy": referrer,
    } = signIn.headers();
    const { "referrer-policy": linkReferrer } = link.headers();

    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(framing).toBe("DENY");
    expect(contentType).toBe("nosniff");
    expect(referrer).toBe("same-origin");
    expect(linkReferrer).toBe("no-referrer");
  });
});
