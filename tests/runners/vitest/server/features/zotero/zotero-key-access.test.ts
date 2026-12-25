import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  isZoteroKeyLive,
  steerZotero,
} from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import {
  connectZotero,
  returnFromZotero,
  zoteroGrimoire,
  zoteroUsername,
} from "#tests/shared/zotero/zotero-test-kit.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { disconnectZotero } from "@/server/features/zotero/zotero-connection.ts";
import { readZoteroKey } from "@/server/features/zotero/zotero-sealed-keys.ts";
import { TWO_BOOKS } from "./zotero-sync-test-kit.ts";

vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import(
    "#tests/runners/vitest/shared/router-test-kit.ts"
  );
  return { ...(await importOriginal()), useRouter };
});

describe("a Zotero key's access", () => {
  test("the passage that the owner reconnected from says how it went", async () => {
    const owner = await testUser();
    const { grimoireId, passageId } = await zoteroGrimoire(owner, {
      items: TWO_BOOKS,
    });
    await signIn(owner);
    async function pageAfter(zotero: string): Promise<string> {
      return renderToStaticMarkup(
        await GrimoirePage({
          params: Promise.resolve({ grimoireId }),
          searchParams: Promise.resolve({ section: passageId, zotero }),
        }),
      );
    }

    await expect(pageAfter("no-library")).resolves.toContain(
      ZOTERO_COPY.setup.noLibrary,
    );
    await expect(pageAfter("anything-else")).resolves.not.toContain(
      ZOTERO_COPY.setup.noLibrary,
    );
  });

  test.for([
    ["refuses the library", { user: { library: false, write: true } }],
    ["leaves the library out", { user: { notes: true } }],
    ["names only groups", { groups: { all: { library: true } } }],
    ["is missing", undefined],
  ] as const)(
    "a key whose access %s is revoked and connects nothing",
    async ([, access]) => {
      const owner = await testUser();
      const username = zoteroUsername();
      const earlier = await connectZotero(owner, username);
      await steerZotero(username, { kind: "set-access", access });

      await expect(returnFromZotero(owner, username)).resolves.toContain(
        "zotero=no-library",
      );
      await expect(steerZotero(username, { kind: "count-keys" })).resolves.toBe(
        "1",
      );

      // The connection from before stays.
      await expect(readZoteroKey(owner.id)).resolves.toMatchObject({
        apiKey: earlier,
      });
      await expect(isZoteroKeyLive(earlier)).resolves.toBe(true);
    },
  );

  test.for([
    ["a new key is revoked", false],
    ["the key that the connection already has stays", true],
  ] as const)(
    "%s when Zotero doesn't say what it can read",
    async ([, isSameKey]) => {
      const owner = await testUser();
      const username = zoteroUsername();
      const earlier = await connectZotero(owner, username);
      spyOnErrorLog();
      const { fetch: askZotero } = globalThis;
      const asked = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation((input, init) => {
          const url = String(input);
          if (url.endsWith("/keys/current") && init?.method !== "DELETE") {
            return Promise.resolve(
              new Response("", { status: HTTP_STATUS.serviceUnavailable }),
            );
          }
          if (url.endsWith("/oauth/access") && isSameKey) {
            return Promise.resolve(
              new Response(
                new URLSearchParams([
                  ["oauth_token", earlier],
                  ["oauth_token_secret", earlier],
                ]),
              ),
            );
          }
          return askZotero(input, init);
        });

      await expect(returnFromZotero(owner, username)).resolves.toContain(
        "zotero=failed",
      );

      asked.mockRestore();

      await expect(steerZotero(username, { kind: "count-keys" })).resolves.toBe(
        "1",
      );
      await expect(isZoteroKeyLive(earlier)).resolves.toBe(true);
    },
  );

  test("a key that can also write connects", async () => {
    const username = zoteroUsername();
    await steerZotero(username, {
      kind: "set-access",
      access: { user: { library: true, write: true } },
    });

    await expect(
      returnFromZotero(await testUser(), username),
    ).resolves.toContain("zotero=connected");
  });

  test("connecting again or disconnecting works, and says so, when Zotero doesn't revoke the key", async () => {
    const owner = await testUser();
    const username = zoteroUsername();
    const first = await connectZotero(owner, username);
    await steerZotero(username, { kind: "keep-keys", isKeeping: true });
    const log = spyOnErrorLog();

    await expect(returnFromZotero(owner, username)).resolves.toContain(
      "zotero=earlier-key-kept",
    );
    await expect(isZoteroKeyLive(first)).resolves.toBe(true);

    const second = await readZoteroKey(owner.id);

    expect(second?.apiKey).not.toBe(first);
    await expect(disconnectZotero(owner.id)).resolves.toBe("not-revoked");
    await expect(readZoteroKey(owner.id)).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledWith(
      "[zotero-error] unavailable in deleteKey",
      expect.stringContaining("HTTP 503"),
    );

    // A key that Zotero no longer has needs no warning.
    await steerZotero(username, { kind: "keep-keys", isKeeping: false });
    await connectZotero(owner, username);
    await steerZotero(username, { kind: "revoke-keys" });

    await expect(disconnectZotero(owner.id)).resolves.toBe("disconnected");
  });
});
