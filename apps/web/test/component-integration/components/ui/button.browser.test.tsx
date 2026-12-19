import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "@/client/shared/ui/button.tsx";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { THEMES } from "@/shared/presentation/themes/themes.ts";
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
});
