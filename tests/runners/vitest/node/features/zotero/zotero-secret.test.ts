import { afterEach, describe, expect, test, vi } from "vitest";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import {
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";

const SEALED_WITH_SESSION_SECRET = /^enc:v1:/u;
const SEALED_WITH_KEY_SECRET = /^enc:v2:/u;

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

    await expect(
      openZoteroSecret(stored.slice(0, -1), context),
    ).rejects.toThrow(ZoteroSecretError);

    vi.stubEnv("SESSION_SECRET", "another-session-secret-for-zotero-tests");

    await expect(openZoteroSecret(stored, context)).rejects.toThrow(
      ZoteroSecretError,
    );
  });

  test.for([
    { kind: "connection", owner: sampleUserId() },
    { kind: "authorization", owner: sampleUserId(), token: "oauth-token" },
  ] as const)(
    "a stored $kind sealed with ZOTERO_KEY_SECRET needs no session secret, which still opens an earlier one",
    async (context) => {
      vi.stubEnv("SESSION_SECRET", "session-secret-for-zotero-tests");
      vi.stubEnv("ZOTERO_KEY_SECRET", undefined);
      const earlier = await sealZoteroSecret("earlier-secret", context);

      expect(earlier).toMatch(SEALED_WITH_SESSION_SECRET);

      vi.stubEnv("ZOTERO_KEY_SECRET", "key-secret-for-zotero-tests");
      const stored = await sealZoteroSecret("secret", context);

      expect(stored).toMatch(SEALED_WITH_KEY_SECRET);
      await expect(openZoteroSecret(earlier, context)).resolves.toBe(
        "earlier-secret",
      );

      vi.stubEnv("SESSION_SECRET", "another-session-secret-for-zotero-tests");

      await expect(openZoteroSecret(stored, context)).resolves.toBe("secret");

      vi.stubEnv("ZOTERO_KEY_SECRET", undefined);

      await expect(openZoteroSecret(stored, context)).rejects.toThrow(
        ZoteroSecretError,
      );
    },
  );
});
