// Zotero controls whose request gets no answer, as when the connection drops:
// the page says so and keeps what the user entered, rather than give way to
// the error page. An error of Next's own, such as a redirect, goes on to Next.

import { redirect } from "next/navigation";
import type { JSX } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  changeZoteroReferenceAction,
  syncZoteroPassageAction,
} from "@/actions/features/zotero/zotero-actions.ts";
import {
  connectZoteroAction,
  createZoteroPassageAction,
  disconnectZoteroAction,
} from "@/actions/features/zotero/zotero-setup-actions.ts";
import { NotificationProvider } from "@/components/features/site/notification.tsx";
import { ZoteroPassagePage } from "@/components/features/zotero/zotero-passage-page.tsx";
import { ZoteroSetupPanel } from "@/components/features/zotero/zotero-setup.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { ZoteroSetup } from "@/domain/features/zotero/zotero-setup.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";
import {
  reference,
  zoteroPassage,
} from "../../support/zotero/reference-test-kit.ts";

const LIST: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;
const SETUP: typeof ZOTERO_COPY.setup = ZOTERO_COPY.setup;
const QUEST_ID = grimoireIdFixture();
const DROPPED = new TypeError("Failed to fetch");
const EMMA = reference("Austen, Jane", "Emma");
const CONNECTED: ZoteroSetup = {
  kind: "connected",
  connection: { username: "maren.ashford", writeAccess: true },
  collections: [
    { key: "BOTANY01", name: "Botany", count: undefined, children: [] },
    { key: "GARDEN04", name: "Gardens", count: undefined, children: [] },
  ],
};

const PASSAGE: JSX.Element = (
  <ZoteroPassagePage
    questId={QUEST_ID}
    zotero={zoteroPassage({ references: [EMMA] })}
    owner={true}
  />
);

function setupPanel(setup: ZoteroSetup): JSX.Element {
  return (
    <ZoteroSetupPanel
      questId={QUEST_ID}
      setup={setup}
      outcome={undefined}
      shared={false}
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

  test("the Sync button says Zotero could not be reached and can be pressed again", async () => {
    await render(PASSAGE);
    const sync = page.getByRole(...named("button", LIST.sync));
    await sync.click();

    await expect
      .element(page.getByText(ZOTERO_COPY.problems["zotero-unavailable"]))
      .toBeVisible();
    await expect.element(sync).toBeEnabled();
  });

  test("disconnect says the change was not saved and keeps the account", async () => {
    await render(setupPanel(CONNECTED));
    const change = page.getByRole(...named("button", SETUP.steps.changeName));
    await change.click();
    await page
      .getByRole(...named("button", SETUP.disconnectConfirm.confirm))
      .click();

    await expect
      .element(page.getByText(PASSAGES_COPY.saveFailed))
      .toBeVisible();
    await expect.element(change).toBeEnabled();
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

  test("create keeps the collection, checkmarks and tag the owner chose", async () => {
    await render(setupPanel(CONNECTED));
    const gardens = page.getByRole(...named("radio", "Gardens"));
    const checkable = page.getByRole(...named("checkbox", SETUP.checkable));
    const tag = page.getByRole(...named("textbox", SETUP.tag));
    await gardens.click();
    await checkable.click();
    await userEvent.fill(tag, "finished");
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
    await expect.element(tag).toHaveValue("finished");
  });

  test.each([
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
