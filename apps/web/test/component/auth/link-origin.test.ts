import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { linkOrigin } from "@/server/features/accounts/emailed-link.ts";

describe("the origin for emailed links and callbacks", () => {
  beforeEach(() => {
    vi.stubEnv("APP_ORIGIN", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("VERCEL_BRANCH_URL", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("uses an explicitly configured origin", () => {
    vi.stubEnv("APP_ORIGIN", "https://example.test/");

    expect(linkOrigin()).toBe("https://example.test");
  });

  test("uses the deployment domain for a production deployment", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "production.example.test");

    expect(linkOrigin()).toBe("https://production.example.test");
  });

  test("uses the deployment's branch domain for previews", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "production.example.test");
    vi.stubEnv("VERCEL_BRANCH_URL", "preview.example.test");

    expect(linkOrigin()).toBe("https://preview.example.test");
  });

  test("uses the deployment URL when a preview has no branch domain", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "preview.example.test");

    expect(linkOrigin()).toBe("https://preview.example.test");
  });

  test("uses the local server's configured port during development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("PORT", "3494");

    expect(linkOrigin()).toBe("http://localhost:3494");
  });

  test("requires a configured origin outside development and Vercel", () => {
    expect(linkOrigin).toThrow("APP_ORIGIN is not set");
  });

  test.each([
    "ftp://example.test",
    "https://name@example.test",
    "https://example.test/path",
    "https://example.test?query",
    "https://example.test#fragment",
  ])("refuses invalid configured origin %j", (origin) => {
    vi.stubEnv("APP_ORIGIN", origin);

    expect(linkOrigin).toThrow("configured site origin");
  });
});
