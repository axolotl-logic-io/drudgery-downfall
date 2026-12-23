// Connecting Zotero and importing a collection, through the built site and
// the run's fake Zotero (test/support/zotero/fake-zotero.ts), whose origin
// playwright.config.ts copies into ZOTERO_API_ORIGIN. The server tests
// (test/component-integration/zotero/zotero-connect.server.test.ts) cover
// each case's rules; this test covers the OAuth round trip through the
// browser and the pages it lands on.

import { expect } from "@playwright/test";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { newPassageKindName } from "../support/parts/new-passage/names.ts";
import { syncZoteroPassage } from "../support/parts/zotero/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { check, click, fill, open } from "../support/stable/playwright.ts";
import { steerZotero } from "../support/zotero/fake-zotero-kit.ts";
import { ZOTERO_CONSENT } from "../support/zotero/fake-zotero-oauth.ts";
import { zoteroUsername } from "../support/zotero/zotero-test-kit.ts";

// The Reading collection's choice, named for it and then its count.
const READING = /^Reading/u;

// The checkmark of the collection's one reference.
const EMMA = /Emma/u;

test.describe("a new Zotero List passage", () => {
  test("is created from a collection after connecting Zotero, and keeps a checkmark through a sync", async ({
    account,
    page,
    testData,
  }) => {
    const username = zoteroUsername();
    const reading = await steerZotero(username, {
      kind: "add-collection",
      name: "Reading",
    });
    await steerZotero(username, {
      kind: "add-item",
      item: {
        bib: "Austen, Jane. <i>Emma</i>. Penguin, 2003.",
        collections: [reading],
      },
    });
    const grimoire = await testData.grimoire("Thesis");
    await logIn(page, account);

    // The dialog's second step, named for a Zotero List passage.
    const setup = page.getByRole(
      ...named(
        "dialog",
        GRIMOIRE_OVERVIEW_COPY.newPassage.titleOf("zotero-collection"),
      ),
    );

    const connect = setup.getByRole(
      ...named("button", ZOTERO_COPY.setup.connect),
    );

    await test.step("declining in Zotero returns to the New passage dialog to try again", async () => {
      await open(page, `/grimoires/${grimoire.id}`);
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
      await click(connect, { state: "pending" });
      await click(page.getByRole(...named("button", ZOTERO_CONSENT.deny)), {
        state: "server",
      });
      await expect(
        setup.getByText(ZOTERO_COPY.setup.connectFailed),
      ).toBeVisible();
    });

    await test.step("approving in Zotero shows the account's collections", async () => {
      await click(connect, { state: "pending" });
      await fill(page.getByLabel("Username"), username, { state: "server" });
      await click(page.getByRole(...named("button", ZOTERO_CONSENT.allow)), {
        state: "server",
      });
      await expect(
        setup.getByText(ZOTERO_COPY.setup.connectedNow),
      ).toBeAttached();
      await expect(
        setup.getByText(ZOTERO_COPY.setup.connected(username)),
      ).toBeAttached();
      await expect(
        setup.getByText(ZOTERO_COPY.setup.steps.connectedAs(username), {
          exact: true,
        }),
      ).toBeVisible();
    });

    await test.step("creating and syncing opens the new passage with its entries", async () => {
      await page.setViewportSize({ width: 320, height: 640 });
      await check(setup.getByRole(...named("radio", READING)));
      await check(
        setup.getByRole(...named("checkbox", ZOTERO_COPY.setup.checkable)),
      );
      const create = setup.getByRole(
        ...named("button", ZOTERO_COPY.setup.create),
      );
      await expect(create).toBeInViewport();
      await click(create);
      await expect(
        page.getByRole(...named("heading", "Reading", { level: 1 })),
      ).toBeVisible();
      const references = page.getByRole(...named("list", "Reading"));
      await expect(references.getByText("Emma", { exact: true })).toBeVisible();
      await expect(
        page.getByRole(...named("button", ZOTERO_COPY.list.sync)),
      ).toBeVisible();
    });

    await test.step("a checkmark made here stays through a sync", async () => {
      const mark = page.getByRole(...named("checkbox", EMMA));
      await check(mark);
      await syncZoteroPassage(page);
      await expect(mark).toBeChecked();
    });
  });
});
