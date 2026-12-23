import { Tabs } from "@base-ui/react/tabs";
import { afterEach, describe, expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { BackLink } from "@/components/base/back-link.tsx";
import { Button } from "@/components/base/button.tsx";
import { PanelRows } from "@/components/base/panel-section.tsx";
import { Tab, TabList } from "@/components/base/tabs.tsx";
import { DEFAULT_THEME } from "@/components/features/appearance/themes.ts";
import { SETTINGS_COPY } from "@/copy/features/accounts/settings.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import { reduceMotion } from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";
import { applyTheme } from "../../themes/theme-test-kit.ts";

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
  ["button", ESSAY_COPY.save],
  ["button", ESSAY_COPY.notes.delete],
  ["button", ESSAY_COPY.cancel],
  ["button", GRIMOIRE_OVERVIEW_COPY.pinned.title],
  ["button", SETTINGS_COPY.heading],
  ["button", ESSAY_COPY.remove],
  ["button", ESSAY_COPY.rename],
  ["button", DRAFT_ITEM],
  ["button", GRIMOIRE_OVERVIEW_COPY.newPassage.details],
  ["button", ZOTERO_COPY.settings.remove],
  ["link", GRIMOIRE_OVERVIEW_COPY.newPassage.back],
  ["tab", SEGMENTED_TAB],
  ["tab", FOLDER_TAB],
] as const;

describe("buttons on touch", () => {
  afterEach(async () => {
    await reduceMotion("no-preference");
  });

  test("hovering button, row, item, link, and tab controls does not apply sticky hover styles", {
    tags: ["visual-pointer"],
  }, async () => {
    applyTheme(DEFAULT_THEME);
    await reduceMotion();
    await render(
      <div>
        <Button variant="primary">{ESSAY_COPY.save}</Button>
        <Button tone="danger">{ESSAY_COPY.notes.delete}</Button>
        <Button variant="secondary">{ESSAY_COPY.cancel}</Button>
        <Button variant="chip">{GRIMOIRE_OVERVIEW_COPY.pinned.title}</Button>
        <Button variant="icon" icon="settings" label={SETTINGS_COPY.heading} />
        <Button
          variant="icon"
          icon="trash"
          tone="danger"
          label={ESSAY_COPY.remove}
        />
        <PanelRows>
          <Button variant="row">{ESSAY_COPY.rename}</Button>
        </PanelRows>
        <Button variant="item">{DRAFT_ITEM}</Button>
        <Button variant="link">
          {GRIMOIRE_OVERVIEW_COPY.newPassage.details}
        </Button>
        <Button variant="link" tone="danger">
          {ZOTERO_COPY.settings.remove}
        </Button>
        <BackLink href="#back">
          {GRIMOIRE_OVERVIEW_COPY.newPassage.back}
        </BackLink>
        <Tabs.Root value={null}>
          <TabList appearance="segmented">
            <Tab appearance="segmented" value="sample">
              {SEGMENTED_TAB}
            </Tab>
          </TabList>
        </Tabs.Root>
        <Tabs.Root value={null}>
          <TabList appearance="folder">
            <Tab appearance="folder" value="sample">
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
