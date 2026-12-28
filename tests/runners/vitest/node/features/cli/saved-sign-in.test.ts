import {
  mkdir,
  readdir,
  readFile,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { scratchDirectory } from "#tests/shared/scratch-directory.mts";
import {
  readSignIn,
  saveSignIn,
  withSignInLock,
} from "@/cli/drudgery/shared/saved-sign-in.ts";
import { settingsFolder, siteOrigin } from "@/cli/drudgery/shared/settings.ts";

const SITE = "https://example.test";
const OTHER = "https://other.test";
const SIGN_IN = {
  accessToken: "access",
  accessEndsAtMs: 1000,
  refreshToken: "refresh",
};
const ANY_ACCESS = 0o077;

beforeEach(() => {
  vi.stubEnv("XDG_CONFIG_HOME", scratchDirectory("cli-sign-in"));
});

async function isReadByOthers(path: string): Promise<boolean> {
  // biome-ignore lint/suspicious/noBitwiseOperators: file modes are bits
  return ((await stat(path)).mode & ANY_ACCESS) !== 0;
}

describe(saveSignIn, () => {
  test("keeps one sign-in for each site, for this account only", async () => {
    await expect(readSignIn(SITE)).resolves.toBeUndefined();
    await withSignInLock(async () => {
      await saveSignIn(SITE, SIGN_IN);
      await saveSignIn(OTHER, { ...SIGN_IN, accessToken: "other" });
      await saveSignIn(SITE, { ...SIGN_IN, accessToken: "next" });
    });

    await expect(readSignIn(SITE)).resolves.toMatchObject({
      accessToken: "next",
    });
    await expect(readdir(settingsFolder())).resolves.toStrictEqual([
      "sign-in.json",
    ]);
    await expect(isReadByOthers(settingsFolder())).resolves.toBe(false);
    await expect(
      isReadByOthers(join(settingsFolder(), "sign-in.json")),
    ).resolves.toBe(false);

    await withSignInLock(() => saveSignIn(SITE, undefined));
    await expect(readSignIn(SITE)).resolves.toBeUndefined();
    await expect(readSignIn(OTHER)).resolves.toMatchObject({
      accessToken: "other",
    });
  });

  test("replaces a damaged file", async () => {
    await mkdir(settingsFolder(), { recursive: true });
    const file = join(settingsFolder(), "sign-in.json");
    await writeFile(file, '{"https://exa');

    await expect(readSignIn(SITE)).resolves.toBeUndefined();
    await withSignInLock(() => saveSignIn(SITE, SIGN_IN));
    expect(JSON.parse(await readFile(file, "utf8"))).toStrictEqual({
      [SITE]: SIGN_IN,
    });
  });
});

describe(withSignInLock, () => {
  test("runs one command at a time, and frees the lock after a fault", async () => {
    const steps: string[] = [];
    const started = Promise.withResolvers<undefined>();
    const first = Promise.withResolvers<undefined>();
    const failing = withSignInLock(async () => {
      steps.push("first starts");
      started.resolve(undefined);
      await first.promise;
      steps.push("first ends");
      throw new Error("A fault");
    });
    await started.promise;
    const second = withSignInLock(() => {
      steps.push("second");
      return Promise.resolve();
    });
    setTimeout(() => {
      first.resolve(undefined);
    }, 150);

    await expect(failing).rejects.toThrow("A fault");
    await second;
    expect(steps).toStrictEqual(["first starts", "first ends", "second"]);
  });

  test("ignores a lock that a stopped command left", async () => {
    await mkdir(settingsFolder(), { recursive: true });
    const lock = join(settingsFolder(), "sign-in.json.lock");
    await writeFile(lock, "");
    const longAgo = new Date(Date.now() - 60_000);
    await utimes(lock, longAgo, longAgo);

    await expect(withSignInLock(() => Promise.resolve("ran"))).resolves.toBe(
      "ran",
    );
  });
});

describe(siteOrigin, () => {
  test.each([
    [undefined, "https://drudgery.fun"],
    ["https://example.test", "https://example.test"],
    ["http://localhost:3000/", "http://localhost:3000"],
    ["http://127.0.0.1:3000", "http://127.0.0.1:3000"],
  ])("reads %s as %s", (named, origin) => {
    vi.stubEnv("DRUDGERY_SITE", named);

    expect(siteOrigin()).toBe(origin);
  });

  test.each([
    "",
    "example.test",
    "http://example.test",
    "http://localhost.example.test",
    "https://example.test/path",
    "https://ada@example.test",
    "ftp://127.0.0.1",
  ])('refuses "%s"', (named) => {
    vi.stubEnv("DRUDGERY_SITE", named);

    expect(() => siteOrigin()).toThrow("DRUDGERY_SITE must be an address");
  });
});
