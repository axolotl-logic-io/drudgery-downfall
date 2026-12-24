import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  check,
  click,
  fill,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { newPassageKindName } from "#tests/shared/parts/new-passage/names.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ZOTERO_CONSENT } from "#tests/shared/zotero/fake-zotero-oauth.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import { zoteroUsername } from "#tests/shared/zotero/zotero-test-kit.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

// The Reading collection's choice, named for it and then its count.
const READING = /^Reading/u;

test.describe("a new Zotero List passage", () => {
  test("is created from a collection after connecting Zotero", async ({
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

    await test.step("choosing a Zotero List asks to connect Zotero", async () => {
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
      await expect(connect).toBeVisible();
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
  });
});
