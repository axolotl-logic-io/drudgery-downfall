import { afterEach, describe, expect, test, vi } from "vitest";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import {
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";

describe("encryption of Zotero credentials", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("a sealed authorization belongs only to its user and OAuth token", async () => {
    vi.stubEnv("SESSION_SECRET", "session-secret-for-zotero-tests");
    const owner = sampleUserId();
    const other = sampleUserId();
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

  test("a stored secret can still be opened", async () => {
    vi.stubEnv("SESSION_SECRET", "a fixed session secret for é tests");
    const owner = USER_ID.parse("018f0000-0000-7000-8000-000000000001");

    await expect(
      openZoteroSecret(
        "enc:v1:bEvvEl85uxWmknBd.3i_4L144l4cttdSLcmQqBnwXFhGpX5_4CLA",
        { kind: "connection", owner },
      ),
    ).resolves.toBe("an-api-key");
  });

  test("a secret sealed under another session secret, or damaged, can't be opened", async () => {
    vi.stubEnv("SESSION_SECRET", "session-secret-for-zotero-tests");
    const context = { kind: "connection", owner: sampleUserId() } as const;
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
