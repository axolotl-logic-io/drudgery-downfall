import { describe, expect, test } from "vitest";
import { isFromThisSite } from "@/server/features/accounts/browser-access.ts";
import { readSmallJson } from "@/server/features/analytics/small-json.ts";

const LIMIT = 20;

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request("https://site.test/api/analytics", {
    method: "POST",
    body,
    headers,
  });
}

describe(readSmallJson, () => {
  test("reads a small body", async () => {
    await expect(readSmallJson(post('{"a":"é"}'), LIMIT)).resolves.toStrictEqual({
      kind: "read",
      value: { a: "é" },
    });
  });

  test("refuses a body over the limit, whatever its length header says", async () => {
    const long = JSON.stringify("x".repeat(LIMIT));

    await expect(readSmallJson(post(long), LIMIT)).resolves.toStrictEqual({
      kind: "too-large",
    });
    await expect(
      readSmallJson(post("1", { "content-length": "999" }), LIMIT),
    ).resolves.toStrictEqual({ kind: "too-large" });
  });

  test("refuses a body that isn't JSON", async () => {
    await expect(readSmallJson(post("{"), LIMIT)).resolves.toStrictEqual({
      kind: "invalid",
    });
  });
});

describe(isFromThisSite, () => {
  test.each([
    ["same-origin", true],
    ["same-site", false],
    ["cross-site", false],
    ["none", false],
  ])("answers a %s request with %s", (site, expected) => {
    expect(isFromThisSite(post("1", { "sec-fetch-site": site }))).toBe(expected);
  });

  test("refuses a request that doesn't say", () => {
    expect(isFromThisSite(post("1"))).toBe(false);
  });
});
