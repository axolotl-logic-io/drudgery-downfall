// Quick Add with controlled replies at its I/O boundary. The built-site
// Quick Add flow checks persistence through the real Server Action.

import { usePathname } from "next/navigation";
import type { ComponentProps, JSX } from "react";
import { beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { QuickAdd } from "@/components/features/quick-add/quick-add.tsx";
import {
  PageHeader,
  SiteLinks,
} from "@/components/features/site/page-header.tsx";
import { SitePanel } from "@/components/features/site/site-panel.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import type { QuickAddGrimoire } from "@/domain/features/quick-add/quick-add.ts";
import { quickAdd } from "../../../../support/parts/quick-add/browser.ts";
import { sitePanel } from "../../../../support/parts/site-panel/browser.ts";
import {
  PHONE_VIEWPORT,
  setViewport,
  tabForward,
} from "../../../../support/stable/browser.ts";
import { containing, named } from "../../../../support/stable/named.ts";
import { FOX_GRIMOIRE } from "../../../app/page-fixtures.ts";
import { applyTheme } from "../../../themes/theme-test-kit.ts";

const PLANS_ID = "6b778253-0b8a-4c2f-9072-3768bccb3e56";
const PASSAGES: QuickAddGrimoire["passages"] = [
  { id: PLANS_ID, name: "Plans", type: "task" },
  {
    id: "ddd24b82-23a2-4b82-80c5-886b70093227",
    name: "Sketches",
    type: "tally",
  },
];

const OTHER_GRIMOIRE: QuickAddGrimoire = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Kiln",
  passages: PASSAGES,
  sharing: { kind: "private" },
};

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);

type QuickAddInputs = ComponentProps<typeof QuickAdd>;
type QuickAddOffer = Awaited<ReturnType<QuickAddInputs["loadAction"]>>;
type QuickAddResult = Awaited<ReturnType<QuickAddInputs["saveAction"]>>;

const OFFERED: readonly QuickAddGrimoire[] = [
  OTHER_GRIMOIRE,
  {
    id: FOX_GRIMOIRE.id,
    name: FOX_GRIMOIRE.name,
    sharing: FOX_GRIMOIRE.sharing,
    passages: PASSAGES,
  },
];

function quickAddHeader({
  loadAction = async (): Promise<QuickAddOffer> => ({
    kind: "saved",
    grimoires: OFFERED,
  }),
  saveAction = async (): Promise<QuickAddResult> => ({ kind: "saved" }),
}: Partial<QuickAddInputs>): JSX.Element {
  const add = <QuickAdd loadAction={loadAction} saveAction={saveAction} />;
  return (
    <PageHeader
      panel={<SitePanel links={<SiteLinks signedIn={true} quickAdd={add} />} />}
    />
  );
}

async function openQuickAdd(
  inputs: Partial<QuickAddInputs> = {},
  options: { readonly loading?: boolean } = {},
): Promise<void> {
  await render(quickAddHeader(inputs));
  await quickAdd.open(options);
}

describe("the Quick Add dialog", () => {
  beforeEach(() => {
    applyTheme();
  });

  describe("adding a task", () => {
    test("shows pending and saved feedback and keeps the chosen grimoire and passage", {
      tags: ["feedback-recovery"],
    }, async () => {
      vi.mocked(usePathname).mockReturnValue(`/grimoires/${FOX_GRIMOIRE.id}`);
      const reply = Promise.withResolvers<QuickAddResult>();
      await openQuickAdd({ saveAction: () => reply.promise });

      const dialog = quickAdd.dialog();

      await expect.element(dialog).toBeVisible();
      await expect.element(sitePanel.dialog()).not.toBeInTheDocument();

      const grimoire = quickAdd.grimoire();

      await expect.element(grimoire).toHaveValue(FOX_GRIMOIRE.name);

      const text = quickAdd.text();

      await expect.element(text).toHaveFocus();

      await quickAdd.submitButton().click();

      await expect
        .element(text)
        .toHaveAccessibleDescription(
          containing(QUICK_ADD_COPY.problem("empty")),
        );
      await expect.element(text).toHaveFocus();

      const passage = quickAdd.passage();
      await passage.fill("Sketch");
      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{Enter}");

      await expect.element(passage).toHaveValue("Sketches");
      await expect.element(text).toHaveAccessibleName(QUICK_ADD_COPY.textLabel);

      await text.fill("Glaze the blue bowl");
      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole(...named("button", QUICK_ADD_COPY.saving)))
        .toBeDisabled();
      await expect.element(text).toHaveFocus();
      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();
      await expect.element(text).toHaveValue("");

      reply.resolve({ kind: "saved" });

      await expect.element(quickAdd.submitButton()).toBeEnabled();
      await expect
        .element(dialog.getByRole(...named("status", "")))
        .toHaveTextContent(
          QUICK_ADD_COPY.savedToPassage(FOX_GRIMOIRE.name, "Sketches"),
        );
      await expect.element(text).toHaveValue("");
      await expect.element(grimoire).toHaveValue(FOX_GRIMOIRE.name);
      await expect.element(passage).toHaveValue("Sketches");
      await expect.element(text).toHaveFocus();

      await userEvent.keyboard("{Escape}");

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(sitePanel.trigger()).toHaveFocus();
    });

    test("a saved task can be undone in the dialog", {
      tags: ["feedback-recovery"],
    }, async () => {
      const historyRequest = {
        grimoireId: FOX_GRIMOIRE.id,
        passageId: PASSAGE_ID.parse(PLANS_ID),
        change: { kind: "undo", version: 3 },
      } as const;
      vi.mocked(changeTaskAction).mockResolvedValueOnce({ kind: "saved" });
      await openQuickAdd({
        saveAction: async () => ({ kind: "saved", historyRequest }),
      });
      const dialog = quickAdd.dialog();
      await quickAdd.text().fill("Glaze the blue bowl");
      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole("status"))
        .toHaveTextContent(
          QUICK_ADD_COPY.savedToPassage(OTHER_GRIMOIRE.name, "Plans"),
        );

      await dialog.getByRole(...named("button", PASSAGES_COPY.undo)).click();

      await expect
        .element(dialog.getByRole("status"))
        .toHaveTextContent(PASSAGES_COPY.undoneChange);
      expect(changeTaskAction).toHaveBeenCalledExactlyOnceWith(historyRequest);
    });

    test("the notice of a saved task goes as the next one saves", {
      tags: ["feedback-recovery"],
    }, async () => {
      const next = Promise.withResolvers<QuickAddResult>();
      onTestFinished(() => {
        next.resolve({ kind: "saved" });
      });
      const saveAction = vi
        .fn<QuickAddInputs["saveAction"]>()
        .mockResolvedValueOnce({
          kind: "saved",
          historyRequest: {
            grimoireId: FOX_GRIMOIRE.id,
            passageId: PASSAGE_ID.parse(PLANS_ID),
            change: { kind: "undo", version: 3 },
          },
        })
        .mockReturnValueOnce(next.promise);
      await openQuickAdd({ saveAction });
      const dialog = quickAdd.dialog();
      await quickAdd.text().fill("Glaze the blue bowl");
      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole("status"))
        .toHaveTextContent(
          QUICK_ADD_COPY.savedToPassage(OTHER_GRIMOIRE.name, "Plans"),
        );

      await quickAdd.text().fill("Fire on Friday");
      await quickAdd.submitButton().click();

      await expect
        .element(dialog.getByRole(...named("button", QUICK_ADD_COPY.saving)))
        .toBeDisabled();
      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();
    });

    test("a dropped request to open it is explained in the dialog", async () => {
      await openQuickAdd({
        loadAction: () => Promise.reject(new TypeError("Failed to fetch")),
      });

      await expect
        .element(quickAdd.dialog().getByRole("alert"))
        .toHaveTextContent(QUICK_ADD_COPY.loadFailed);
      await expect.element(quickAdd.closeButton()).toHaveFocus();
    });

    test.each([
      { missing: "grimoires", grimoires: [] },
      {
        missing: "passages",
        grimoires: [{ ...OTHER_GRIMOIRE, passages: [] }],
      },
    ])(
      "focus starts on Close when there are no $missing to add to",
      {
        tags: ["keyboard-focus"],
      },
      async ({ grimoires }) => {
        await openQuickAdd({
          loadAction: () => Promise.resolve({ kind: "saved", grimoires }),
        });

        await expect.element(quickAdd.closeButton()).toHaveFocus();
      },
    );

    test("the dialog stays open until its save is answered", async () => {
      const reply = Promise.withResolvers<QuickAddResult>();
      await openQuickAdd({ saveAction: () => reply.promise });
      const dialog = quickAdd.dialog();
      await quickAdd.text().fill("Glaze the blue bowl");
      await quickAdd.submitButton().click();
      const close = quickAdd.closeButton();

      await expect.element(close).toBeDisabled();

      await userEvent.keyboard("{Escape}");

      await expect.element(dialog).toBeVisible();

      reply.resolve({ kind: "saved" });

      await expect.element(close).toBeEnabled();
    });

    test("a refusal restores the draft and leaves focus ready for a keyboard retry", {
      tags: ["feedback-recovery"],
    }, async () => {
      const first = Promise.withResolvers<QuickAddResult>();
      const retry = Promise.withResolvers<QuickAddResult>();
      const replies = [first.promise, retry.promise];
      await setViewport(PHONE_VIEWPORT);
      await openQuickAdd({
        saveAction: () => {
          const reply = replies.shift();
          if (reply === undefined) {
            throw new Error("Unexpected Quick Add submission");
          }
          return reply;
        },
      });

      const dialog = quickAdd.dialog();

      await expect
        .element(quickAdd.grimoire())
        .toHaveValue(OTHER_GRIMOIRE.name);

      const text = quickAdd.text();
      await text.fill("Fire on Friday");
      await quickAdd.submitButton().click();

      await expect.element(text).toHaveValue("");

      first.resolve({
        kind: "problem",
        text: QUICK_ADD_COPY.passageUnavailable,
      });

      await expect
        .element(dialog.getByRole("alert"))
        .toHaveTextContent(QUICK_ADD_COPY.passageUnavailable);
      await expect.element(text).toHaveValue("Fire on Friday");
      await expect
        .element(
          dialog.getByRole(...named("button", SITE_COPY.closeNotification)),
        )
        .not.toBeInTheDocument();

      const save = quickAdd.submitButton();

      await expect.element(text).toHaveFocus();

      // Plans is a task passage, so its checked-off choice comes before Add.
      await tabForward();

      await expect
        .element(
          dialog.getByRole(
            ...named("checkbox", QUICK_ADD_COPY.checkedOffLabel),
          ),
        )
        .toHaveFocus();

      await tabForward();

      await expect.element(save).toHaveFocus();

      await userEvent.keyboard("{Enter}");

      await expect.element(dialog.getByRole("status")).not.toBeInTheDocument();

      retry.resolve({ kind: "saved" });

      await expect
        .element(dialog.getByRole("status"))
        .toHaveTextContent(
          QUICK_ADD_COPY.savedToPassage(OTHER_GRIMOIRE.name, "Plans"),
        );
      await expect.element(save).toBeEnabled();
      await expect.element(text).toHaveValue("");
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
        PHONE_VIEWPORT.width,
      );
    });
  });
});
