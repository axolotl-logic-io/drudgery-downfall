import { chooseOption } from "../../support/stable/combobox.browser.ts";
// Quick Add with controlled replies at its I/O boundary. The built-site
// Quick Add flow checks persistence through the real Server Action.

import { usePathname } from "next/navigation";
import type { ComponentProps, JSX } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { QuickAdd } from "@/client/features/quick-add/quick-add.tsx";
import {
  AccountLinks,
  PageHeader,
} from "@/client/features/site/page-header.tsx";
import { SitePanel } from "@/client/features/site/site-panel.tsx";
import type {
  QuickAddGrimoire,
  QuickAddRequest,
} from "@/shared/domain/passages/quick-add.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { QUICK_ADD_COPY } from "@/shared/presentation/copy/quick-add.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { quickAdd } from "../../support/parts/quick-add/browser.ts";
import {
  panelButton,
  sitePanel,
} from "../../support/parts/site-panel/browser.ts";
import {
  PHONE_VIEWPORT,
  setViewport,
  tabForward,
} from "../../support/stable/browser.ts";
import { containing, named } from "../../support/stable/named.ts";
import { FOX_GRIMOIRE } from "../app/page-fixtures.ts";
import { applyTheme } from "../themes/theme-test-kit.ts";

const TODAY = "2026-11-30";

const PASSAGES: QuickAddGrimoire["passages"] = [
  { id: "6b778253-0b8a-4c2f-9072-3768bccb3e56", name: "Plans", type: "task" },
  {
    id: "ddd24b82-23a2-4b82-80c5-886b70093227",
    name: "Sketches",
    type: "plain",
  },
  {
    id: "0f4f3c38-6a55-4d8e-9a43-0f8f7f1f6d21",
    name: "Deadlines",
    type: "date",
  },
];

const OTHER_GRIMOIRE: QuickAddGrimoire = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Kiln",
  passages: PASSAGES,
  sharing: { kind: "private" },
  today: TODAY,
};

vi.mock(
  import("next/navigation"),
  () => import("../components/router-test-kit.ts"),
);

type QuickAddInputs = ComponentProps<typeof QuickAdd>;
type QuickAddResult = Awaited<ReturnType<QuickAddInputs["saveAction"]>>;

const OFFERED: readonly QuickAddGrimoire[] = [
  OTHER_GRIMOIRE,
  {
    id: FOX_GRIMOIRE.id,
    name: FOX_GRIMOIRE.name,
    sharing: FOX_GRIMOIRE.sharing,
    passages: PASSAGES,
    today: TODAY,
  },
];

function quickAddHeader({
  loadAction = async (): Promise<readonly QuickAddGrimoire[]> => OFFERED,
  saveAction = async (): Promise<QuickAddResult> => ({ kind: "saved" }),
}: Partial<QuickAddInputs>): JSX.Element {
  const add = <QuickAdd loadAction={loadAction} saveAction={saveAction} />;
  return (
    <PageHeader panel={<SitePanel links={<AccountLinks quickAdd={add} />} />} />
  );
}

async function openQuickAdd(
  inputs: Partial<QuickAddInputs> = {},
  options: { readonly loading?: boolean } = {},
): Promise<void> {
  await render(quickAddHeader(inputs));
  await quickAdd.open(options);
}

describe("Quick Add", () => {
  beforeEach(() => {
    applyTheme();
  });

  describe("use_case_quick_add", () => {
    test("shows pending and saved feedback and keeps the chosen quest and list", {
      tags: ["feedback-recovery"],
    }, async () => {
      vi.mocked(usePathname).mockReturnValue(`/grimoires/${FOX_GRIMOIRE.id}`);
      const reply = Promise.withResolvers<QuickAddResult>();
      await openQuickAdd({ saveAction: () => reply.promise });

      const dialog = quickAdd.dialog();

      await expect.element(dialog).toBeVisible();
      await expect.element(sitePanel()).not.toBeInTheDocument();

      const quest = quickAdd.quest();

      await expect.element(quest).toHaveValue(FOX_GRIMOIRE.name);

      const text = quickAdd.text();
      await quickAdd.submitButton().click();

      await expect
        .element(text)
        .toHaveAccessibleDescription(
          containing(QUICK_ADD_COPY.problem("empty")),
        );
      await expect.element(text).toHaveFocus();

      const list = quickAdd.list();
      await list.fill("Sketch");

      await expect
        .element(page.getByRole(...named("option", "Sketches")))
        .toHaveAccessibleDescription(PASSAGES_COPY.kinds.plain);

      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{Enter}");

      await expect.element(list).toHaveValue("Sketches");
      await expect.element(text).toHaveAccessibleName("Spell");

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
      await expect.element(quest).toHaveValue(FOX_GRIMOIRE.name);
      await expect.element(list).toHaveValue("Sketches");
      await expect.element(text).toHaveFocus();

      await userEvent.keyboard("{Escape}");

      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(panelButton()).toHaveFocus();
    });

    test("into a Prophecies passage, Add moves to the Date step, whose Back keeps the text and whose Add prophecy sends the day", {
      tags: ["keyboard-focus"],
    }, async () => {
      vi.mocked(usePathname).mockReturnValue(`/grimoires/${FOX_GRIMOIRE.id}`);
      const sent: QuickAddRequest[] = [];
      await openQuickAdd({
        saveAction: (request: QuickAddRequest): Promise<QuickAddResult> => {
          sent.push(request);
          return Promise.resolve({ kind: "saved" });
        },
      });
      const dialog = quickAdd.dialog();
      const text = quickAdd.text();
      await chooseOption(quickAdd.list(), "Deadlines");

      await expect
        .element(text)
        .toHaveAccessibleName(QUICK_ADD_COPY.textLabel("date"));

      await text.fill("Grant deadline");
      await quickAdd.submitButton().click();

      // The Date step, in the same dialog, starts on the quest's today.
      const step = dialog.getByRole(
        ...named("group", DATES_COPY.quickAdd.step),
      );

      await expect.element(step).toBeVisible();
      await expect.element(text).not.toBeInTheDocument();
      await expect.element(dialog.getByText("Grant deadline")).toBeVisible();
      await expect
        .element(
          step.getByRole(...named("button", dayWords(TODAY, TODAY).name)),
        )
        .toHaveFocus();
      expect(sent).toStrictEqual([]);

      // Back keeps the text, which takes focus.
      await dialog
        .getByRole(...named("button", DATES_COPY.quickAdd.back))
        .click();

      await expect.element(text).toHaveValue("Grant deadline");
      await expect.element(text).toHaveFocus();

      await quickAdd.submitButton().click();
      const next = step.getByRole(
        ...named("button", DATES_COPY.dialog.nextMonth),
      );
      await next.click();
      await next.click();
      await step
        .getByRole(...named("button", dayWords("2027-01-15", TODAY).name))
        .click();
      await dialog.getByRole(...named("button", DATES_COPY.dialog.add)).click();

      await expect
        .element(dialog.getByRole(...named("status", "")))
        .toHaveTextContent(
          QUICK_ADD_COPY.savedToPassage(FOX_GRIMOIRE.name, "Deadlines"),
        );
      await expect.element(text).toHaveValue("");
      await expect.element(text).toHaveFocus();
      expect(sent).toStrictEqual([
        {
          questId: FOX_GRIMOIRE.id,
          listId: "0f4f3c38-6a55-4d8e-9a43-0f8f7f1f6d21",
          text: "Grant deadline",
          day: "2027-01-15",
        },
      ]);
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

      await expect.element(quickAdd.quest()).toHaveValue(OTHER_GRIMOIRE.name);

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

      // Plans is a task list, so its checked-off choice comes before Add.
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
