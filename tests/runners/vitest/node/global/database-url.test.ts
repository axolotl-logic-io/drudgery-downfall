import { afterEach, expect, test, vi } from "vitest";
import {
  readDatabaseUrl,
  readDatabaseUrlForTooling,
} from "@/server/shared/env.ts";

const DATABASE = "postgres://db.example.test/site";

function withMode(mode: string): readonly string[] {
  return [
    `${DATABASE}?sslmode=${mode}`,
    `${DATABASE}?sslmode=${mode}&other=require`,
    `${DATABASE}?other=require&sslmode=${mode}`,
  ];
}

function readBoth(url: string): readonly string[] {
  vi.stubEnv("DATABASE_URL", url);
  return [readDatabaseUrl(), readDatabaseUrlForTooling()];
}

afterEach(() => {
  vi.unstubAllEnvs();
});

test.for([
  ["prefer", "verify-full"],
  ["require", "verify-full"],
  ["verify-ca", "verify-full"],
  ["verify-full", "verify-full"],
  ["disable", "disable"],
] as const)(
  "a database URL with sslmode=%s is read with %s",
  ([written, read]) => {
    expect(withMode(written).flatMap(readBoth)).toStrictEqual(
      withMode(read).flatMap((url) => [url, url]),
    );
  },
);

test("a database URL without an SSL mode is read as it is", () => {
  expect(readBoth(DATABASE)).toStrictEqual([DATABASE, DATABASE]);
});
