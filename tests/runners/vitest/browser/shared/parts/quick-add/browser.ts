import { type Locator, page } from "vitest/browser";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { click, shown } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { quickAddPassageName } from "#tests/shared/parts/quick-add/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

function trigger(): Locator {
  return sitePanel.dialog().getByRole(...named("button", t("quickAdd.panelItem")));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", t("quickAdd.heading")));
}

function text(): Locator {
  return dialog().getByRole(...named("textbox", t("taskWords.task")));
}

function repeat(choice: Cadence | "oneOff"): Locator {
  const name = choice === "oneOff" ? t("cadence.oneOff") : t(`cadence.${choice}.label`);
  return dialog().getByRole(...named("radio", name));
}

function passage(name: string, type: ListPassageKind = "task"): Locator {
  return dialog().getByRole(...named("radio", quickAddPassageName(name, type)));
}

function newPassage(): Locator {
  return dialog().getByRole(...named("radio", t("quickAdd.newPassage")));
}

function newPassageName(): Locator {
  return dialog().getByRole(...named("textbox", t("passages.fields.name")));
}

function grimoire(name: string): Locator {
  return dialog().getByRole(...named("radio", name));
}

function toGrimoireButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.toGrimoire")));
}

function toPassageButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.toPassage")));
}

function backButton(step: "grimoire" | "passage"): Locator {
  return dialog().getByRole(...named("button", t(`quickAdd.back.${step}`)));
}

function submitButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.save")));
}

function closeButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.close")));
}

async function open(): Promise<void> {
  await sitePanel.open();
  await click(trigger());
  await shown(dialog());
}

async function toPassages(value: string): Promise<void> {
  await text().fill(value);
  await click(toGrimoireButton());
  await click(toPassageButton());
  await shown(submitButton());
}

async function savedTo(passageName: string, grimoireName: string): Promise<void> {
  await shown(
    dialog()
      .getByRole("status")
      .filter({
        hasText: t("quickAdd.savedToPassage", { passage: passageName, grimoire: grimoireName }),
      }),
  );
}

const quickAdd = {
  backButton,
  closeButton,
  dialog,
  grimoire,
  newPassage,
  newPassageName,
  open,
  passage,
  repeat,
  savedTo,
  submitButton,
  text,
  toGrimoireButton,
  toPassageButton,
  toPassages,
  trigger,
};

export { quickAdd };
