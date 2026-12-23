import { expect } from "@playwright/test";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { saveZoteroConnection } from "@/server/db/features/zotero/zotero-connection-writes.ts";
import { readZoteroOrigins } from "@/server/infrastructure/env.ts";
import { readAccess } from "@/server/infrastructure/zotero/zotero-oauth.ts";
import { processSetting } from "../../../../scripts/node-environment.ts";
import { newPassageKindName } from "../support/parts/new-list/names.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import { check, click } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

test.describe("collection import from the Zotero Web API", () => {
  test("imports a reference when the owner chooses Create and sync", async ({
    account,
    page,
    testData,
  }) => {
    const key = processSetting("zoteroTestKey")?.trim();
    const collection = processSetting("zoteroTestCollection")?.trim();
    const reference = processSetting("zoteroTestReference")?.trim();
    requireTestCondition(
      key !== undefined &&
        key !== "" &&
        collection !== undefined &&
        collection !== "" &&
        reference !== undefined &&
        reference !== "",
      "Set PB_ZOTERO_TEST_KEY, PB_ZOTERO_TEST_COLLECTION and PB_ZOTERO_TEST_REFERENCE.",
    );
    requireTestCondition(
      readZoteroOrigins().api === "https://api.zotero.org",
      "Run the Zotero test with api.zotero.org as ZOTERO_API_ORIGIN.",
    );

    const access = await readAccess(key);
    requireTestCondition(!access.write, "Use a read-only Zotero API key.");
    await saveZoteroConnection(account.id, key, access);
    const quest = await testData.quest("Reading");
    await logIn(page, account, `/grimoires/${quest.id}`);
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
      ),
    );
    const kinds = page.getByRole(
      ...named("dialog", GRIMOIRE_OVERVIEW_COPY.newPassage.title),
    );
    await check(
      kinds.getByRole(
        ...named("radio", newPassageKindName("zotero-collection")),
      ),
    );
    await click(
      kinds.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.newPassage.next),
      ),
    );
    const setup = page.getByRole(
      ...named(
        "dialog",
        GRIMOIRE_OVERVIEW_COPY.newPassage.titleOf("zotero-collection"),
      ),
    );
    await check(setup.getByRole(...named("radio", containing(collection))));
    await click(setup.getByRole(...named("button", ZOTERO_COPY.setup.create)));

    await expect(
      page.getByRole(...named("heading", collection, { level: 1 })),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("list", collection)).getByText(reference),
    ).toBeVisible();
  });
});
