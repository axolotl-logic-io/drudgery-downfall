import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";

describe("client addresses for sign-in limits", () => {
  beforeEach(() => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("TRUST_FORWARDED_FOR", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("uses Vercel's verified address when forwarding headers disagree", () => {
    vi.stubEnv("VERCEL", "1");

    expect(
      clientKeyFromHeaders(
        new Headers({
          "x-forwarded-for": "192.0.2.1",
          "x-real-ip": "192.0.2.2",
          "x-vercel-forwarded-for": "2001:db8::1",
        }),
      ),
    ).toBe("2001:db8:0:0");
  });

  test.for([
    { address: "2001:db8::1", key: "2001:db8:0:0" },
    { address: "2001:DB8:0:0:ffff:ffff:ffff:ffff", key: "2001:db8:0:0" },
    { address: "2001:db8:0:1::1", key: "2001:db8:0:1" },
    { address: "2001:db8:1:2:3:4:5:6", key: "2001:db8:1:2" },
    { address: "::1", key: "0:0:0:0" },
    { address: "::ffff:192.0.2.1", key: "192.0.2.1" },
    { address: "::ffff:c000:201", key: "192.0.2.1" },
  ])("counts $address as $key", ({ address, key }) => {
    vi.stubEnv("VERCEL", "1");

    expect(
      clientKeyFromHeaders(new Headers({ "x-vercel-forwarded-for": address })),
    ).toBe(key);
  });

  test("trusts only the address appended by a configured proxy", () => {
    vi.stubEnv("TRUST_FORWARDED_FOR", "1");

    expect(
      clientKeyFromHeaders(
        new Headers({
          "x-forwarded-for": "192.0.2.1, 192.0.2.2",
          "x-real-ip": "192.0.2.3",
        }),
      ),
    ).toBe("192.0.2.2");
  });

  test("ignores forwarded addresses without a configured proxy", () => {
    expect(
      clientKeyFromHeaders(
        new Headers({
          "x-forwarded-for": "192.0.2.1",
          "x-real-ip": "192.0.2.2",
          "x-vercel-forwarded-for": "192.0.2.3",
        }),
      ),
    ).toBe("unknown");
  });

  test.for(["", "unavailable", "192.0.2.1, 192.0.2.2"])(
    "shares the fallback bucket when Vercel has no verified address (%j)",
    (address) => {
      vi.stubEnv("VERCEL", "1");

      expect(
        clientKeyFromHeaders(
          new Headers({
            "x-forwarded-for": "192.0.2.1",
            "x-vercel-forwarded-for": address,
          }),
        ),
      ).toBe("unknown");
    },
  );
});
