import {
  type BrowserContext,
  expect,
  type Page,
  type PlaywrightTestOptions,
} from "@playwright/test";
import {
  APPEARANCE_PREFERENCE_PATH,
  THEME_ATTRIBUTE,
} from "@/components/features/appearance/theme-choice.ts";
import {
  DEFAULT_THEME,
  type Theme,
} from "@/components/features/appearance/themes.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { requireTestCondition } from "../test-condition.ts";
import { test as base } from "./fixtures.ts";

interface AccessibilityFixtures {
  readonly theme: Theme;
  readonly auditedAppearance: undefined;
}

interface AppearanceDependencies
  extends Pick<PlaywrightTestOptions, "baseURL"> {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly theme: Theme;
}

// Set the theme for this test's browser and verify that the audited
// document actually used it. The default browser context owns the cookie.
async function useAuditedAppearance(
  { baseURL, context, page, theme }: AppearanceDependencies,
  use: (value: undefined) => Promise<void>,
): Promise<void> {
  requireTestCondition(
    baseURL !== undefined,
    "The appearance cookie needs the site's base URL",
  );
  const response = await context.request.put(APPEARANCE_PREFERENCE_PATH, {
    headers: { origin: baseURL },
    data: { theme },
  });
  expect(response.status()).toBe(HTTP_STATUS.noContent);

  await use(undefined);

  await expect
    .poll(() =>
      page.evaluate(
        (attribute) => document.documentElement.getAttribute(attribute),
        THEME_ATTRIBUTE,
      ),
    )
    .toBe(theme);
}

const test = base.extend<AccessibilityFixtures>({
  theme: [DEFAULT_THEME, { option: true }],
  auditedAppearance: [useAuditedAppearance, { auto: true }],
});

export { test };
