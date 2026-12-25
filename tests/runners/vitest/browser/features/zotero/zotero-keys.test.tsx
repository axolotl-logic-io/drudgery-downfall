import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { replace } from "#tests/runners/vitest/shared/router-test-kit.ts";
import {
  reference,
  zoteroPassage,
} from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { newPassageKindName } from "#tests/shared/parts/new-passage/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { disconnectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { NewPassageDialog } from "@/components/features/grimoires/new-passage-dialog.tsx";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { MOST_ZOTERO_OBJECTS } from "@/constants/features/zotero/zotero.ts";
import type {
  ZoteroOutcome,
  ZoteroSetup,
} from "@/domain/features/zotero/zotero-setup.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const ZOTERO_KEYS_PAGE = "https://www.zotero.org/settings/keys";
const CONNECTED: ZoteroSetup = {
  kind: "connected",
  connection: { username: "maren.ashford" },
  collections: [],
};

function alertOf(text: string): Locator {
  return page.getByRole("alert").filter({ hasText: text });
}

function setup(state: ZoteroSetup, outcome?: ZoteroOutcome): JSX.Element {
  const href = grimoirePath(GRIMOIRE_ID);
  return (
    <NewPassageDialog
      grimoireId={GRIMOIRE_ID}
      zotero={{
        href,
        back: href,
        setup: (
          <ZoteroSetupPanel
            grimoireId={GRIMOIRE_ID}
            setup={state}
            outcome={outcome}
            shared={false}
          />
        ),
      }}
    />
  );
}

describe("a Zotero key that Zotero didn't revoke", () => {
  test("disconnect warns that it may still work, and links to Zotero's keys", async () => {
    vi.mocked(disconnectZoteroAction).mockResolvedValue({
      kind: "saved",
      revoked: false,
    });
    const view = await renderInSite(setup(CONNECTED));
    await page
      .getByRole(...named("button", t("zotero.setup.steps.disconnect")))
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole(
        ...named("button", t("zotero.setup.disconnectConfirm.confirm")),
      )
      .click();

    await expect.element(alertOf(t("zotero.setup.keyKept"))).toBeVisible();

    await view.rerender(setup({ kind: "not-connected" }));

    await expect
      .element(page.getByRole(...named("button", t("zotero.setup.connect"))))
      .toBeVisible();
    await expect.element(alertOf(t("zotero.setup.keyKept"))).toBeVisible();
    await expect
      .element(page.getByRole(...named("link", t("zotero.setup.checkKeys"))))
      .toHaveAttribute("href", ZOTERO_KEYS_PAGE);
  });

  test("disconnect says nothing when Zotero revoked it", async () => {
    vi.mocked(disconnectZoteroAction).mockResolvedValue({
      kind: "saved",
      revoked: true,
    });
    await renderInSite(setup(CONNECTED));
    await page
      .getByRole(...named("button", t("zotero.setup.steps.disconnect")))
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole(
        ...named("button", t("zotero.setup.disconnectConfirm.confirm")),
      )
      .click();

    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await expect
      .element(alertOf(t("zotero.setup.keyKept")))
      .not.toBeInTheDocument();
  });
});

describe("coming back from Zotero", () => {
  test("a passage of another kind leaves the setup, so the page doesn't open it again", async () => {
    await renderInSite(setup({ kind: "not-connected" }));
    await page
      .getByRole(...named("button", t("grimoireOverview.newPassage.back")))
      .click();
    await page.getByRole(...named("radio", newPassageKindName("task"))).click();
    await page
      .getByRole(...named("button", t("grimoireOverview.newPassage.next")))
      .click();

    expect(replace).toHaveBeenCalledWith(grimoirePath(GRIMOIRE_ID), {
      scroll: false,
    });
  });

  function passageAfter(outcome: ZoteroOutcome, isOwner: boolean): JSX.Element {
    return (
      <ZoteroPassagePage
        grimoireId={GRIMOIRE_ID}
        zotero={zoteroPassage({
          references: [reference("Austen, Jane", "Emma")],
        })}
        owner={isOwner}
        outcome={outcome}
      />
    );
  }

  test("setup says which permission to leave on when the key can't read the library", async () => {
    await renderInSite(setup({ kind: "not-connected" }, "no-library"));

    await expect.element(alertOf(t("zotero.setup.noLibrary"))).toBeVisible();
  });

  test.for([
    ["setup", setup(CONNECTED, "earlier-key-kept")],
    ["a passage", passageAfter("earlier-key-kept", true)],
  ] as const)(
    "%s warns that the earlier key may still work, and links to Zotero's keys",
    async ([, content]) => {
      await renderInSite(content);
      const warning = alertOf(t("zotero.setup.earlierKeyKept"));

      await expect.element(warning).toBeVisible();
      await expect
        .element(
          warning.getByRole(...named("link", t("zotero.setup.checkKeys"))),
        )
        .toHaveAttribute("href", ZOTERO_KEYS_PAGE);
    },
  );

  test("setup says that Zotero's access ended when an import found so", async () => {
    await renderInSite(setup({ kind: "not-connected" }, "access-ended"));

    await expect
      .element(alertOf(t("zotero.setup.importProblems.access-ended")))
      .toBeVisible();
  });

  test.for(["too-many", "unavailable"] as const)(
    "setup says why it can't list the collections: %s",
    async (collections) => {
      await renderInSite(setup({ ...CONNECTED, collections }));

      await expect
        .element(
          page.getByText(
            t(`zotero.setup.collectionsProblems.${collections}`, {
              max: MOST_ZOTERO_OBJECTS,
            }),
          ),
        )
        .toBeVisible();
    },
  );

  test("a member isn't told about the owner's keys", async () => {
    await renderInSite(passageAfter("earlier-key-kept", false));

    await expect
      .element(page.getByRole(...named("list", "Reading")))
      .toBeVisible();
    await expect
      .element(alertOf(t("zotero.setup.earlierKeyKept")))
      .not.toBeInTheDocument();
  });
});
