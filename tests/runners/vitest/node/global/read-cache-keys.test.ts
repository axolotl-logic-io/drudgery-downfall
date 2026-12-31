/// <reference types="vite/client" />
import { describe, expect, test } from "vitest";

const SOURCES: Readonly<Record<string, string>> = import.meta.glob<string>("/src/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
});

const CACHED_FUNCTION =
  /function (?<name>\w+)\((?<parameters>[^)]*)\)[^{]*\{\s*"use cache(?<kind>[^"]*)";/gu;
const READER_FIRST = /^\s*(?:(?:user|owner): UserId\b|people: readonly UserId\[\])/u;

function sharedCachedFunctions(): { name: string; parameters: string }[] {
  return Object.values(SOURCES).flatMap((source) =>
    [...source.matchAll(CACHED_FUNCTION)].flatMap((match) => {
      const { name = "", parameters = "", kind = "" } = match.groups ?? {};
      if (kind !== "") {
        return [];
      }
      return [{ name, parameters }];
    }),
  );
}

describe("read cache keys", () => {
  test("every cached read takes its reader, or the people it reads, first", () => {
    const cached = sharedCachedFunctions();

    expect(cached.map(({ name }) => name)).toContain("readGrimoireIndex");
    expect(cached.filter(({ parameters }) => !READER_FIRST.test(parameters))).toStrictEqual([]);
  });
});
