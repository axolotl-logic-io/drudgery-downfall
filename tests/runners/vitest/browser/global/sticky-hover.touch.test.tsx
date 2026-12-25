import { Tabs } from "@base-ui/react/tabs";
import { describe, expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { reduceMotion } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { BackLink } from "@/components/base/back-link.tsx";
import { Button } from "@/components/base/button.tsx";
import { PanelRows } from "@/components/base/panel-section.tsx";
import { Tab, TabList } from "@/components/base/tabs.tsx";

interface HoverSnapshot {
  readonly backgroundColor: string;
  readonly borderColor: string;
  readonly boxShadow: string;
  readonly color: string;
  readonly filter: string;
  readonly textDecorationLine: string;
  readonly textDecorationThickness: string;
  readonly transform: string;
  readonly translate: string;
}

interface HoverTransition {
  readonly before: HoverSnapshot;
  readonly after: HoverSnapshot;
}

function hoverSnapshot(element: Element): HoverSnapshot {
  const style = getComputedStyle(element);
  return {
    backgroundColor: style.backgroundColor,
    borderColor: style.borderColor,
    boxShadow: style.boxShadow,
    color: style.color,
    filter: style.filter,
    textDecorationLine: style.textDecorationLine,
    textDecorationThickness: style.textDecorationThickness,
    transform: style.transform,
    translate: style.translate,
  };
}

async function measureHover(control: Locator): Promise<HoverTransition> {
  const before = hoverSnapshot(control.element());
  await control.hover();
  return { before, after: hoverSnapshot(control.element()) };
}

const DRAFT_ITEM = "Draft outline";
const SEGMENTED_TAB = "Almanac";
const FOLDER_TAB = "Chronicle";
const CONTROLS = [
  ["button", t("essay.save")],
  ["button", t("essay.removeEssay")],
  ["button", t("essay.cancel")],
  ["button", t("grimoireOverview.pinned.title")],
  ["button", t("settings.heading")],
  ["button", t("essay.remove")],
  ["button", t("essay.rename")],
  ["button", DRAFT_ITEM],
  ["button", t("grimoireOverview.newPassage.details")],
  ["button", t("zotero.settings.remove")],
  ["link", t("grimoireOverview.newPassage.back")],
  ["tab", SEGMENTED_TAB],
  ["tab", FOLDER_TAB],
] as const;

describe("controls on touch", () => {
  test("buttons, rows, items, links and tabs keep their look when hovered", async () => {
    await reduceMotion();
    await render(
      <div>
        <Button variant="primary">{t("essay.save")}</Button>
        <Button tone="danger">{t("essay.removeEssay")}</Button>
        <Button variant="secondary">{t("essay.cancel")}</Button>
        <Button variant="chip">{t("grimoireOverview.pinned.title")}</Button>
        <Button variant="icon" icon="settings" label={t("settings.heading")} />
        <Button
          variant="icon"
          icon="trash"
          tone="danger"
          label={t("essay.remove")}
        />
        <PanelRows>
          <Button variant="row">{t("essay.rename")}</Button>
        </PanelRows>
        <Button variant="item">{DRAFT_ITEM}</Button>
        <Button variant="link">
          {t("grimoireOverview.newPassage.details")}
        </Button>
        <Button variant="link" tone="danger">
          {t("zotero.settings.remove")}
        </Button>
        <BackLink href="#back">
          {t("grimoireOverview.newPassage.back")}
        </BackLink>
        <Tabs.Root value={null}>
          <TabList variant="segmented">
            <Tab variant="segmented" value="sample">
              {SEGMENTED_TAB}
            </Tab>
          </TabList>
        </Tabs.Root>
        <Tabs.Root value={null}>
          <TabList variant="folder">
            <Tab variant="folder" value="sample">
              {FOLDER_TAB}
            </Tab>
          </TabList>
        </Tabs.Root>
      </div>,
    );

    await CONTROLS.reduce(async (previous: Promise<void>, [role, name]) => {
      await previous;
      const { before, after } = await measureHover(
        page.getByRole(...named(role, name)),
      );

      expect(after, name).toStrictEqual(before);
    }, Promise.resolve());
  });
});
