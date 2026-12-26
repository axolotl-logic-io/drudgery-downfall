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
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ZOTERO_CONSENT } from "#tests/shared/zotero/fake-zotero-oauth.ts";
import { steerZotero } from "#tests/shared/zotero/fake-zotero-test-kit.ts";
import { zoteroUsername } from "#tests/shared/zotero/zotero-test-kit.ts";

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

    const setup = page.getByRole(
      ...named(
        "dialog",
        t("grimoireOverview.newPassage.titleOf", {
          kind: t("passages.kinds.zotero-collection"),
        }),
      ),
    );

    const connect = setup.getByRole(
      ...named("button", t("zotero.setup.connect")),
    );

    await test.step("choosing a Zotero List asks to connect Zotero", async () => {
      await open(page, `/grimoires/${grimoire.id}`);
      await click(
        page.getByRole(
          ...named("button", t("grimoireOverview.allPassages.newPassage")),
        ),
      );
      const kinds = page.getByRole(
        ...named("dialog", t("grimoireOverview.newPassage.title")),
      );
      await check(
        kinds.getByRole(
          ...named("radio", newPassageKindName("zotero-collection")),
        ),
      );
      await click(
        kinds.getByRole(
          ...named("button", t("grimoireOverview.newPassage.next")),
        ),
      );
      await expect(connect).toBeVisible();
    });

    await test.step("approving in Zotero shows the account's collections", async () => {
      await click(connect);
      await fill(page.getByLabel("Username"), username);
      await click(page.getByRole(...named("button", ZOTERO_CONSENT.allow)));
      await expect(
        setup.getByText(t("zotero.setup.connectedNow")),
      ).toBeAttached();
      await expect(
        setup.getByText(t("zotero.setup.steps.connectedAs", { username }), {
          exact: true,
        }),
      ).toBeVisible();
    });

    await test.step("creating and syncing opens the new passage with its entries", async () => {
      await page.setViewportSize({ width: 320, height: 640 });
      await check(setup.getByRole(...named("radio", READING)));
      await check(
        setup.getByRole(...named("checkbox", t("zotero.setup.checkable"))),
      );
      const create = setup.getByRole(
        ...named("button", t("zotero.setup.create")),
      );
      await expect(create).toBeInViewport();
      await click(create);
      await expect(
        page.getByRole(...named("heading", "Reading", { level: 1 })),
      ).toBeVisible();
      const references = page.getByRole(...named("list", "Reading"));
      await expect(references.getByText("Emma", { exact: true })).toBeVisible();
      await expect(
        page.getByRole(...named("button", t("zotero.list.sync"))),
      ).toBeVisible();
    });
  });
});
