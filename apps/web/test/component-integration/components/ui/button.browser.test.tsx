import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "@/client/shared/ui/button.tsx";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { DEFAULT_THEME, THEMES } from "@/shared/presentation/themes/themes.ts";
import { PanelRows } from "@/shared/presentation/ui/panel-section.tsx";
import { boxOf, reduceMotion } from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";
import { applyTheme } from "../../themes/theme-test-kit.ts";

const CANCEL: string = PASSAGES_COPY.split("task").cancel;
const FACE_SIZE = 32;
const TOUCH_INSET = 5;

describe("buttons in the chosen appearance", () => {
  afterEach(async () => {
    await reduceMotion(false);
  });

  test.for(THEMES)(
    "icon hover shares the secondary surface and depth in %s",
    {
      tags: ["visual-pointer"],
    },
    async (theme) => {
      applyTheme(theme);
      await reduceMotion();
      await render(
        <>
          <Button variant="secondary">{CANCEL}</Button>
          <Button
            variant="icon"
            icon="settings"
            label={SETTINGS_COPY.heading}
          />
        </>,
      );
      const secondary = page.getByRole(...named("button", CANCEL));
      const icon = page.getByRole(...named("button", SETTINGS_COPY.heading));
      await secondary.hover();
      const rest = getComputedStyle(icon.element()).backgroundColor;
      const { backgroundColor, boxShadow } = getComputedStyle(
        secondary.element(),
      );
      await icon.hover();

      expect(backgroundColor).not.toBe(rest);
      expect(getComputedStyle(icon.element()).backgroundColor).toBe(
        backgroundColor,
      );
      expect(getComputedStyle(icon.element()).boxShadow).toBe(boxShadow);
    },
  );

  test("an icon button keeps its label as its name without a tooltip", async () => {
    await render(
      <Button
        variant="icon"
        icon="close"
        label={SITE_COPY.closeNotification}
      />,
    );
    const button = page.getByRole(
      ...named("button", SITE_COPY.closeNotification),
    );

    await expect.element(button).not.toHaveAttribute("title");
  });

  test("an icon button shows the title its caller passes", async () => {
    await render(
      <Button
        variant="icon"
        icon="close"
        label={SITE_COPY.closeNotification}
        title="Hide this notice"
      />,
    );
    const button = page.getByRole(
      ...named("button", SITE_COPY.closeNotification),
    );

    await expect.element(button).toHaveAttribute("title", "Hide this notice");
  });

  test("a compact icon can be hit outside its visible edge", async () => {
    await render(
      <Button
        variant="icon"
        icon="close"
        label={SITE_COPY.closeNotification}
        size="sm"
      />,
    );
    const button = page.getByRole(
      ...named("button", SITE_COPY.closeNotification),
    );
    const { left, top, width, height } = await boxOf(button);

    expect(height).toBe(FACE_SIZE);
    expect(width).toBe(FACE_SIZE);
    expect(document.elementFromPoint(left + width / 2, top - TOUCH_INSET)).toBe(
      button.element(),
    );
  });

  test("primary and row buttons respond to hover on a hover-capable pointer", {
    tags: ["visual-pointer"],
  }, async () => {
    applyTheme(DEFAULT_THEME);
    await reduceMotion();
    await render(
      <>
        <Button variant="primary">{ESSAY_COPY.save}</Button>
        <PanelRows>
          <Button variant="row">{CANCEL}</Button>
        </PanelRows>
      </>,
    );
    const primary = page.getByRole(...named("button", ESSAY_COPY.save));
    const row = page.getByRole(...named("button", CANCEL));
    const primaryRestFilter = getComputedStyle(primary.element()).filter;
    const rowRestBackground = getComputedStyle(row.element()).backgroundColor;

    await primary.hover();

    expect(getComputedStyle(primary.element()).filter).not.toBe(
      primaryRestFilter,
    );

    await row.hover();

    expect(getComputedStyle(row.element()).backgroundColor).not.toBe(
      rowRestBackground,
    );
  });
});
