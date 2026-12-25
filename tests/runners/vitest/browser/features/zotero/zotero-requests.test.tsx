// Zotero controls whose request gets no answer, as when the connection drops:
// the page says so and keeps what the user entered, rather than give way to
// the error page. An error of Next's own, such as a redirect, goes on to Next.

import { redirect } from "next/navigation";
import type { JSX } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  reference,
  zoteroPassage,
} from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { newPassageKindName } from "#tests/shared/parts/new-passage/names.ts";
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
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ZoteroSetup } from "@/domain/features/zotero/zotero-setup.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

// Tests use Next's own redirect, with the router of the test kit.
vi.mock(import("next/navigation"), async (importOriginal) => {
  const { useRouter } = await import(
    "#tests/runners/vitest/shared/router-test-kit.ts"
  );
  return { ...(await importOriginal()), useRouter };
});

const LIST: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;
const SETUP: typeof ZOTERO_COPY.setup = ZOTERO_COPY.setup;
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

const PASSAGE: JSX.Element = (
  <ZoteroPassagePage
    grimoireId={GRIMOIRE_ID}
    zotero={zoteroPassage({ references: [EMMA] })}
    owner={true}
  />
);

const DIALOG: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;

// The New passage dialog with Zotero setup in it, as when the owner comes back
// from Zotero, or without it, as before it loads.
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
    vi.mocked(syncZoteroPassageAction).mockRejectedValue(DROPPED);
  });

  test("a reference's checkmark goes back and the page says it was not saved", async () => {
    await render(PASSAGE);
    const check = page.getByRole(
      ...named("checkbox", LIST.check(plainText(EMMA.entry))),
    );
    await check.click();

    await expect
      .element(page.getByText(PASSAGES_COPY.saveFailed))
      .toBeVisible();
    await expect.element(check).not.toBeChecked();
  });

  test("the Sync button says that the sync could not be started and can be pressed again", async () => {
    await render(PASSAGE);
    const sync = page.getByRole(...named("button", LIST.sync));
    await sync.click();

    await expect.element(page.getByText(LIST.syncFailed)).toBeVisible();
    await expect.element(sync).toBeEnabled();
  });

  test("disconnect says the change was not saved and keeps the account", async () => {
    await render(setupPanel(CONNECTED));
    const disconnect = page.getByRole(
      ...named("button", SETUP.steps.disconnect),
    );
    await disconnect.click();

    await expect
      .element(page.getByRole("alertdialog"))
      .toMatchTextContent(SETUP.disconnectConfirm.description);

    await page
      .getByRole("alertdialog")
      .getByRole(...named("button", SETUP.disconnectConfirm.confirm))
      .click();

    // The message stays after the confirmation that it came from has closed.
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await expect
      .element(page.getByText(PASSAGES_COPY.saveFailed))
      .toBeVisible();
    await expect.element(disconnect).toBeEnabled();
  });

  test("connect shows the failure beside its button", async () => {
    await render(setupPanel({ kind: "not-connected" }));
    const connect = page.getByRole(...named("button", SETUP.connect));
    await connect.click();

    await expect
      .element(page.getByRole("alert").filter({ hasText: SETUP.connectFailed }))
      .toBeVisible();
    await expect.element(connect).toBeEnabled();
  });

  test("create keeps the collection and checkmarks the owner chose", async () => {
    await render(setupPanel(CONNECTED));
    const gardens = page.getByRole(...named("radio", "Gardens"));
    const checkable = page.getByRole(...named("checkbox", SETUP.checkable));
    await gardens.click();
    await checkable.click();
    await page.getByRole(...named("button", SETUP.create)).click();

    await expect
      .element(
        page
          .getByRole("alert")
          .filter({ hasText: GRIMOIRE_OVERVIEW_COPY.newPassage.failed }),
      )
      .toBeVisible();
    await expect.element(gardens).toBeChecked();
    await expect.element(checkable).toBeChecked();
  });

  test.for([
    {
      request: "connect",
      action: vi.mocked(connectZoteroAction),
      content: setupPanel({ kind: "not-connected" }),
      button: SETUP.connect,
    },
    {
      request: "sync",
      action: vi.mocked(syncZoteroPassageAction),
      content: PASSAGE,
      button: LIST.sync,
    },
  ])(
    "a redirect that answers $request goes on to Next",
    async ({ action, content, button }) => {
      action.mockImplementation(() => redirect("/sign-in"));
      const passedOn = Promise.withResolvers<unknown>();
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container, { onUncaughtError: passedOn.resolve });
      root.render(<NotificationProvider>{content}</NotificationProvider>);
      try {
        await page.getByRole(...named("button", button)).click();

        await expect(passedOn.promise).resolves.toMatchObject({
          message: "NEXT_REDIRECT",
        });
      } finally {
        root.unmount();
        container.remove();
      }
    },
  );
});

describe("the import of a collection", () => {
  test("keeps the New passage dialog open until it is done", async () => {
    const create = holdAction(vi.mocked(createZoteroPassageAction));
    await render(setupPanel(CONNECTED));
    const dialog = page.getByRole(
      ...named("dialog", DIALOG.titleOf("zotero-collection")),
    );
    const cancel = dialog.getByRole(...named("button", DIALOG.cancel));
    await page.getByRole(...named("radio", "Gardens")).click();
    await page.getByRole(...named("button", SETUP.create)).click();
    await create.called;

    await expect
      .element(page.getByRole(...named("button", SETUP.creating)))
      .toBeDisabled();
    await expect.element(cancel).toBeDisabled();
    await expect
      .element(dialog.getByRole(...named("button", DIALOG.close)))
      .toBeDisabled();

    create.answer({ error: SETUP.importProblems["zotero-unavailable"] });

    await expect.element(cancel).toBeEnabled();
    await cancel.click();
    await expect.element(dialog).not.toBeInTheDocument();
  });
});

describe("focus in the Zotero step", () => {
  const firstCollection = page.getByRole(...named("radio", "Botany"));
  const next = page.getByRole(...named("button", DIALOG.next));

  test("goes to the first collection when the step opens", async () => {
    await render(setupPanel(CONNECTED));
    await page.getByRole(...named("button", DIALOG.back)).click();
    await next.click();

    await expect.element(firstCollection).toHaveFocus();
  });

  test("goes to the first collection when the collections load, and the loading text is announced", async () => {
    const view = await render(setupPanel());
    await page
      .getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
      )
      .click();
    const status = page.getByRole("dialog").getByRole("status").element();

    expect(status).toHaveTextContent("");

    await page
      .getByRole(...named("radio", newPassageKindName("zotero-collection")))
      .click();
    await next.click();

    await expect.element(status).toHaveTextContent(DIALOG.loadingZotero);
    await expect
      .element(page.getByRole(...named("button", DIALOG.back)))
      .toHaveFocus();

    await view.rerender(setupPanel(CONNECTED));

    await expect.element(firstCollection).toHaveFocus();
    expect(status).toHaveTextContent("");
  });

  test("goes to Connect once Zotero is disconnected", async () => {
    const disconnect = holdAction(vi.mocked(disconnectZoteroAction));
    const view = await render(setupPanel(CONNECTED));
    await page.getByRole(...named("button", SETUP.steps.disconnect)).click();
    await page
      .getByRole("alertdialog")
      .getByRole(...named("button", SETUP.disconnectConfirm.confirm))
      .click();
    await disconnect.called;
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await view.rerender(setupPanel({ kind: "not-connected" }));
    disconnect.answer({ kind: "saved", revoked: true });

    await expect
      .element(page.getByRole(...named("button", SETUP.connect)))
      .toHaveFocus();
  });
});
