// What the proxy answers a visitor without a session: the sign-in page, whose
// address names the page they opened, so signing in leads there.

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import {
  PAGE_ADDRESS_HEADER,
  SIGN_IN_PATH,
} from "@/constants/shared/routes.ts";
import { proxy } from "@/proxy.ts";

const ORIGIN = "http://localhost";
const TEMPORARY_REDIRECT = 307;
const GRIMOIRE_PATH = "/grimoires/7b0e1a52-3c5d-4f0e-9a63-1d2f8f6c9b10";

function visit(
  address: string,
  init?: ConstructorParameters<typeof NextRequest>[1],
): Response {
  return proxy(new NextRequest(`${ORIGIN}${address}`, init));
}

function signInAddress(destination: string): string {
  return `${ORIGIN}/login?${new URLSearchParams({ next: destination }).toString()}`;
}

describe("signed-out visits", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "signed-out-visits-session-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("to Home need sign-in, which leads to Home on its own", () => {
    expect(visit("/").headers.get("location")).toBe(`${ORIGIN}/login`);
  });

  test.for(["/grimoires", GRIMOIRE_PATH, "/settings", "/badlands", "/timers"])(
    "to %s need sign-in, which leads back there",
    (path) => {
      expect(visit(path).headers.get("location")).toBe(signInAddress(path));
    },
  );

  test("leave a page's query out of the sign-in address", () => {
    expect(
      visit("/grimoires?token=secret&_rsc=1").headers.get("location"),
    ).toBe(signInAddress("/grimoires"));
  });

  test("to an unsafe address keep no destination", () => {
    expect(visit("//evil.example").headers.get("location")).toBe(
      `${ORIGIN}/login`,
    );
  });

  test.for([
    `${SIGN_IN_PATH}?next=%2Fgrimoires`,
    "/login/link?token=secret",
    "/signup",
    "/credits",
    "/api/timer",
    "/timer",
    "/timer/25/15/1763197200000",
    "/timer/50/10/0/extra",
  ])("to %s aren't redirected", (address) => {
    const response = visit(address);

    expect(response.status).toBe(HTTP_STATUS.ok);
    expect(response.headers.has("location")).toBe(false);
  });

  test("give a page its own address, not one the visitor sent", () => {
    const response = visit("/login?next=%2Fsettings", {
      headers: { [PAGE_ADDRESS_HEADER]: "/badlands" },
    });

    expect(
      response.headers.get(`x-middleware-request-${PAGE_ADDRESS_HEADER}`),
    ).toBe("/login?next=%2Fsettings");
  });

  test("answer the prefetch of a page's part with nothing", () => {
    const response = visit("/grimoires", {
      headers: { "next-router-segment-prefetch": "/_tree" },
    });

    expect(response.status).toBe(HTTP_STATUS.noContent);
    expect(response.headers.has("location")).toBe(false);
  });

  // The browser repeats the post at the address it is redirected to.
  test("send a Server Action's post to the sign-in page as a post", () => {
    const response = visit("/grimoires", {
      method: "POST",
      headers: { "next-action": "0" },
    });

    expect(response.status).toBe(TEMPORARY_REDIRECT);
    expect(response.headers.get("location")).toBe(signInAddress("/grimoires"));
  });
});
