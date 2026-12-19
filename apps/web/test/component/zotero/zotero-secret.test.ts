import { afterEach, describe, expect, test, vi } from "vitest";
import {
  openZoteroSecret,
  sealZoteroSecret,
} from "@/server/infrastructure/zotero/zotero-secret.ts";
import { USER_ID } from "@/shared/domain/ids.ts";

describe("Zotero credential encryption", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("a sealed authorization belongs only to its user and OAuth token", async () => {
    vi.stubEnv("SESSION_SECRET", "session-secret-for-zotero-tests");
    const owner = USER_ID.parse(crypto.randomUUID());
    const other = USER_ID.parse(crypto.randomUUID());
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
    ).rejects.toThrow(DOMException);
    await expect(
      openZoteroSecret(stored, {
        kind: "authorization",
        owner,
        token: "other-token",
      }),
    ).rejects.toThrow(DOMException);
    await expect(
      openZoteroSecret(stored, { kind: "connection", owner }),
    ).rejects.toThrow(DOMException);
  });
});
