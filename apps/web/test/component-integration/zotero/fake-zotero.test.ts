import { describe, expect, test } from "vitest";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { REPOSITORY_TEST_BUDGET } from "../../support/test-timeouts.mts";
import { startFakeZotero } from "../../support/zotero/fake-zotero.ts";

const OBJECT_KEY = /^[A-Z0-9]{8}$/u;

describe("the fake Zotero service", () => {
  test("the Zotero fake rejects requests outside its run's URL prefix", async () => {
    const { origin, server } = await startFakeZotero();
    try {
      const path = "/_fake/port-probe";
      const addCollection = {
        method: "POST",
        body: JSON.stringify({ kind: "add-collection", name: "Reading" }),
      };
      const unprefixed = await fetch(new URL(path, origin), {
        ...addCollection,
        signal: AbortSignal.timeout(REPOSITORY_TEST_BUDGET.timeout),
      });

      expect(unprefixed.status).toBe(HTTP_STATUS.notFound);

      const prefixed = await fetch(`${origin}${path}`, {
        ...addCollection,
        signal: AbortSignal.timeout(REPOSITORY_TEST_BUDGET.timeout),
      });

      expect(prefixed.status).toBe(HTTP_STATUS.ok);
      await expect(prefixed.json()).resolves.toMatch(OBJECT_KEY);
    } finally {
      await server[Symbol.asyncDispose]();
    }
  });
});
