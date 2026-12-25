import type { JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  reference,
  zoteroPassage,
} from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { newPassageKindName } from "#tests/shared/parts/new-passage/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  changeZoteroReferenceAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { NewPassageDialog } from "@/components/features/grimoires/new-passage-dialog.tsx";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import type { ZoteroSetup } from "@/domain/features/zotero/zotero-setup.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

const GRIMOIRE_ID = sampleGrimoireId();
const DROPPED = new TypeError("Failed to fetch");
const EMMA = reference("Austen, Jane", "Emma");
const CONNECTED: ZoteroSetup = {
  kind: "connected",
  connection: { username: "maren.ashford" },
  collections: [
    { key: "BOTANY01", name: "Botany", count: undefined, children: [] },
    { key: "GARDEN04", name: "Gardens", count: undefined, children: [] },
  ],
};

const PASSAGE = (
  <ZoteroPassagePage
    grimoireId={GRIMOIRE_ID}
    zotero={zoteroPassage({ references: [EMMA] })}
    owner={true}
  />
);

function setupPanel(setup?: ZoteroSetup): JSX.Element {
  const href = grimoirePath(GRIMOIRE_ID);
  return (
    <NewPassageDialog
      grimoireId={GRIMOIRE_ID}
      zotero={{
        href,
        back: href,
        setup: setup && (
          <ZoteroSetupPanel
            grimoireId={GRIMOIRE_ID}
            setup={setup}
            outcome={undefined}
            shared={false}
          />
        ),
      }}
    />
  );
}

describe("requests to Zotero that get no answer", () => {
  beforeEach(() => {
    vi.mocked(changeZoteroReferenceAction).mockRejectedValue(DROPPED);
    vi.mocked(connectZoteroAction).mockRejectedValue(DROPPED);
    vi.mocked(createZoteroPassageAction).mockRejectedValue(DROPPED);
    vi.mocked(disconnectZoteroAction).mockRejectedValue(DROPPED);
  });

  test("a reference's checkmark goes back and the page says it was not saved", async () => {
    await renderInSite(PASSAGE);
    const check = page.getByRole(
      ...named(
        "checkbox",
        t("zotero.list.check", { entry: plainText(EMMA.entry) }),
      ),
    );
    await check.click();

    await expect
      .element(page.getByText(t("zotero.list.changeFailed")))
      .toBeVisible();
    await expect.element(check).not.toBeChecked();
  });

  test("disconnect says that it failed and keeps the account", async () => {
    await renderInSite(setupPanel(CONNECTED));
    const disconnect = page.getByRole(
      ...named("button", t("zotero.setup.steps.disconnect")),
    );
    await disconnect.click();

    await expect
      .element(page.getByRole("alertdialog"))
      .toMatchTextContent(t("zotero.setup.disconnectConfirm.description"));

    await page
      .getByRole("alertdialog")
      .getByRole(
        ...named("button", t("zotero.setup.disconnectConfirm.confirm")),
      )
      .click();

    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await expect
      .element(page.getByText(t("zotero.setup.disconnectFailed")))
      .toBeVisible();
    await expect.element(disconnect).toBeEnabled();
  });

  test("connect shows the failure beside its button", async () => {
    await renderInSite(setupPanel({ kind: "not-connected" }));
    const connect = page.getByRole(
      ...named("button", t("zotero.setup.connect")),
    );
    await connect.click();

    await expect
      .element(
        page
          .getByRole("alert")
          .filter({ hasText: t("zotero.setup.connectUnsent") }),
      )
      .toBeVisible();
    await expect.element(connect).toBeEnabled();
  });

  test("create keeps the collection and checkmarks the owner chose", async () => {
    await renderInSite(setupPanel(CONNECTED));
    const gardens = page.getByRole(...named("radio", "Gardens"));
    const checkable = page.getByRole(
      ...named("checkbox", t("zotero.setup.checkable")),
    );
    await gardens.click();
    await checkable.click();
    await page.getByRole(...named("button", t("zotero.setup.create"))).click();

    await expect
      .element(
        page
          .getByRole("alert")
          .filter({ hasText: t("grimoireOverview.newPassage.failed") }),
      )
      .toBeVisible();
    await expect.element(gardens).toBeChecked();
    await expect.element(checkable).toBeChecked();
  });
});

describe("a sync that fails", () => {
  test.for([
    {
      answer: "a problem",
      reply: (): ReturnType<typeof syncZoteroPassageAction> =>
        Promise.resolve({
          kind: "problem",
          text: t("zotero.problems.zotero-unavailable"),
        }),
      message: t("zotero.problems.zotero-unavailable"),
    },
    {
      answer: "no answer",
      reply: (): ReturnType<typeof syncZoteroPassageAction> =>
        Promise.reject(DROPPED),
      message: t("zotero.list.syncFailed"),
    },
  ])(
    "$answer shows its message, and Sync can be pressed again",
    async ({ reply, message }) => {
      vi.mocked(syncZoteroPassageAction).mockImplementationOnce(reply);
      await renderInSite(PASSAGE);
      const sync = page.getByRole(...named("button", t("zotero.list.sync")));
      await sync.click();

      await expect.element(page.getByText(message)).toBeVisible();
      await expect.element(sync).toBeEnabled();
    },
  );
});

describe("the import of a collection", () => {
  test("keeps the New passage dialog open until it is done", async () => {
    const create = holdAction(vi.mocked(createZoteroPassageAction));
    await renderInSite(setupPanel(CONNECTED));
    const dialog = page.getByRole(
      ...named(
        "dialog",
        t("grimoireOverview.newPassage.titleOf", {
          kind: t("passages.kinds.zotero-collection"),
        }),
      ),
    );
    const cancel = dialog.getByRole(
      ...named("button", t("grimoireOverview.newPassage.cancel")),
    );
    await page.getByRole(...named("radio", "Gardens")).click();
    await page.getByRole(...named("button", t("zotero.setup.create"))).click();
    await create.called;

    await expect
      .element(page.getByRole(...named("button", t("zotero.setup.creating"))))
      .toBeDisabled();
    await expect.element(cancel).toBeDisabled();
    await expect
      .element(
        dialog.getByRole(
          ...named("button", t("grimoireOverview.newPassage.close")),
        ),
      )
      .toBeDisabled();

    create.answer({
      error: t("zotero.setup.importProblems.zotero-unavailable"),
    });

    await expect.element(cancel).toBeEnabled();
    await cancel.click();
    await expect.element(dialog).not.toBeInTheDocument();
  });
});

describe("focus in the Zotero step", () => {
  const firstCollection = page.getByRole(...named("radio", "Botany"));
  const next = page.getByRole(
    ...named("button", t("grimoireOverview.newPassage.next")),
  );

  test("goes to the first collection when the step opens", async () => {
    await renderInSite(setupPanel(CONNECTED));
    await page
      .getByRole(...named("button", t("grimoireOverview.newPassage.back")))
      .click();
    await next.click();

    await expect.element(firstCollection).toHaveFocus();
  });

  test("goes to the first collection when the collections load, and the loading text is announced", async () => {
    const view = await renderInSite(setupPanel());
    await page
      .getByRole(
        ...named("button", t("grimoireOverview.allPassages.newPassage")),
      )
      .click();
    const status = page.getByRole("dialog").getByRole("status").element();

    expect(status).toHaveTextContent("");

    await page
      .getByRole(...named("radio", newPassageKindName("zotero-collection")))
      .click();
    await next.click();

    await expect
      .element(status)
      .toHaveTextContent(t("grimoireOverview.newPassage.loadingZotero"));
    await expect
      .element(
        page.getByRole(
          ...named("button", t("grimoireOverview.newPassage.back")),
        ),
      )
      .toHaveFocus();

    await view.rerender(setupPanel(CONNECTED));

    await expect.element(firstCollection).toHaveFocus();
    expect(status).toHaveTextContent("");
  });

  test("goes to Connect once Zotero is disconnected", async () => {
    const disconnect = holdAction(vi.mocked(disconnectZoteroAction));
    const view = await renderInSite(setupPanel(CONNECTED));
    await page
      .getByRole(...named("button", t("zotero.setup.steps.disconnect")))
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole(
        ...named("button", t("zotero.setup.disconnectConfirm.confirm")),
      )
      .click();
    await disconnect.called;
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await view.rerender(setupPanel({ kind: "not-connected" }));
    disconnect.answer({ kind: "saved", revoked: true });

    await expect
      .element(page.getByRole(...named("button", t("zotero.setup.connect"))))
      .toHaveFocus();
  });
});
