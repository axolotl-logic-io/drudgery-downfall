import { describe, expect, test } from "vitest";
import {
  localPath,
  requestedDestination,
  signInPath,
} from "@/server/features/accounts/local-path.ts";
import {
  PAGE_ADDRESS_HEADER,
  SIGN_IN_LINK_PATH,
  SIGN_IN_PATH,
} from "@/shared/constants/routes.ts";

const GRIMOIRE_PATH = "/grimoires/7b0e1a52-3c5d-4f0e-9a63-1d2f8f6c9b10";

function destinationOf(address: string): string | undefined {
  return requestedDestination(new Headers({ [PAGE_ADDRESS_HEADER]: address }));
}

describe("a destination after signing in", () => {
  test.for([
    "/grimoires",
    GRIMOIRE_PATH,
    "/settings",
    "/no-such-page",
    "/logins",
    "/apiary",
  ])("can be the page %s", (path) => {
    expect(localPath(path)).toBe(path);
    expect(destinationOf(path)).toBe(path);
  });

  test.for([
    { kind: "protocol-relative", value: "//evil.example" },
    { kind: "protocol-relative after a page", value: "/grimoires//evil" },
    { kind: "backslash", value: String.raw`/\evil.example` },
    { kind: "backslash after a page", value: String.raw`/grimoires\evil` },
    { kind: "encoded slash", value: "/%2Fevil.example" },
    { kind: "encoded backslash", value: "/%5Cevil.example" },
    { kind: "encoded dot segment", value: "/%2e%2e/login" },
    {
      kind: "encoded dot segment and slash",
      value: "/grimoires/%2e%2e%2Fevil",
    },
    { kind: "encoded scheme", value: "/%68ttps:evil.example" },
    { kind: "dot segment", value: "/grimoires/../login" },
    { kind: "absolute", value: "https://evil.example/grimoires" },
    { kind: "script", value: "javascript:alert(1)" },
    { kind: "relative", value: "grimoires" },
    { kind: "line break", value: "/grimoires\n" },
    { kind: "tab", value: "/\t/evil.example" },
    { kind: "fragment", value: "/grimoires#top" },
    { kind: "sign-in", value: "/login" },
    { kind: "sign-in link", value: "/login/link" },
    { kind: "sign-up", value: "/signup" },
    { kind: "API", value: "/api/timer" },
    { kind: "home", value: "/" },
    { kind: "empty", value: "" },
  ])("can't be a $kind address", ({ value }) => {
    expect(localPath(value)).toBeUndefined();
    expect(
      destinationOf(
        `/login?${new URLSearchParams({ next: value }).toString()}`,
      ),
    ).toBeUndefined();
  });

  test.for([undefined, null, ["/grimoires"], new File([], "/grimoires")])(
    "can't be %o",
    (value) => {
      expect(localPath(value)).toBeUndefined();
    },
  );

  test("is the page alone, without its query", () => {
    expect(destinationOf(`${GRIMOIRE_PATH}?token=secret`)).toBe(GRIMOIRE_PATH);
  });

  test("is the one that the sign-in page already carries", () => {
    expect(destinationOf("/login?next=%2Fsettings")).toBe("/settings");
  });

  test.for([
    "/login",
    `${SIGN_IN_PATH}?next=%2Fsettings&next=%2Fgrimoires`,
    "/login/link?token=secret",
    `${SIGN_IN_LINK_PATH}?token=secret&next=%2Fsettings`,
    "/signup?next=%2Fsettings",
  ])("is home from %s", (address) => {
    expect(destinationOf(address)).toBeUndefined();
  });

  test("is home without the page's address", () => {
    expect(requestedDestination(new Headers())).toBeUndefined();
  });
});

describe("the sign-in page's address", () => {
  test("carries the destination", () => {
    expect(signInPath(GRIMOIRE_PATH)).toBe(
      `/login?next=${encodeURIComponent(GRIMOIRE_PATH)}`,
    );
  });

  test("is bare without one", () => {
    expect(signInPath(undefined)).toBe("/login");
  });
});
