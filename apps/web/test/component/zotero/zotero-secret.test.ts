import { afterEach, describe, expect, test, vi } from "vitest";
import {
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";
import { userIdFixture } from "../../support/id-fixtures.ts";

describe("encryption of Zotero credentials", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("a sealed authorization belongs only to its user and OAuth token", async () => {
    vi.stubEnv("SESSION_SECRET", "session-secret-for-zotero-tests");
    const owner = userIdFixture();
    const other = userIdFixture();
    const secret = "request-secret";
    const token = "oauth-token";
    const stored = await sealZoteroSecret(secret, {
      kind: "authorization",
      owner,
      token,
    });

    await expect(
      openZoteroSecret(stored, { kind: "authorization", owner, token }),
    ).resolves.toBe(secret);
    await expect(
      openZoteroSecret(stored, { kind: "authorization", owner: other, token }),
    ).rejects.toThrow(ZoteroSecretError);
    await expect(
      openZoteroSecret(stored, {
        kind: "authorization",
        owner,
        token: "other-token",
      }),
    ).rejects.toThrow(ZoteroSecretError);
    await expect(
      openZoteroSecret(stored, { kind: "connection", owner }),
    ).rejects.toThrow(ZoteroSecretError);
  });

  test("a secret sealed under another session secret, or damaged, can't be opened", async () => {
    vi.stubEnv("SESSION_SECRET", "session-secret-for-zotero-tests");
    const context = { kind: "connection", owner: userIdFixture() } as const;
    const stored = await sealZoteroSecret("api-key", context);

    await expect(openZoteroSecret(`${stored}!`, context)).rejects.toThrow(
      ZoteroSecretError,
    );

    vi.stubEnv("SESSION_SECRET", "another-session-secret-for-zotero-tests");

    await expect(openZoteroSecret(stored, context)).rejects.toThrow(
      ZoteroSecretError,
    );
  });
});
