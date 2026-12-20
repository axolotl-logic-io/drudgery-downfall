import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import CreditsPage from "@/app/credits/page.tsx";
import { CREDITS_COPY } from "@/shared/presentation/copy/credits.ts";
import { tabForward } from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";
import { signOut } from "../../auth/current-user-test-kit.ts";
import { applyTheme } from "../../themes/theme-test-kit.ts";
import { inSiteFrame } from "../site-frame-test-kit.tsx";

// The signed-in header records visible visits and refreshes through the router.
vi.mock(
  import("next/navigation"),
  () => import("../../components/router-test-kit.ts"),
);

// The header reads the experience total for feedback after saves.
vi.mock(
  import("@/server/writes/experience/experience-store.ts"),
  () => import("../../experience/experience-store-test-kit.ts"),
);
vi.mock(
  import("@/server/reads/experience/experience-reads.ts"),
  () => import("../../experience/experience-reads-test-kit.ts"),
);

vi.mock(
  import("@/server/auth/current-user.ts"),
  () => import("../../auth/current-user-test-kit.ts"),
);
// The rendered controls do not submit Server Actions in this case.
vi.mock(import("@/actions/accounts/request-sign-in-link.ts"), () => ({
  requestSignInLinkAction:
    vi.fn<
      typeof import("@/actions/accounts/request-sign-in-link.ts").requestSignInLinkAction
    >(),
}));

describe("Credits", () => {
  beforeEach(() => {
    applyTheme();
  });

  describe("use_case_see_icon_credit", () => {
    test("credits icons and sounds for signed-out visitors", {
      tags: ["discoverability"],
    }, async () => {
      signOut();
      await render(await inSiteFrame(<CreditsPage />));

      await expect
        .element(page.getByRole(...named("heading", CREDITS_COPY.heading)))
        .toBeVisible();
      await expect
        .element(page.getByRole(...named("link", CREDITS_COPY.iconLibrary)))
        .toHaveAttribute("href", "https://lucide.dev");

      const iconLicense = page.getByRole(
        ...named("link", CREDITS_COPY.iconLicense),
      );

      await expect
        .element(iconLicense)
        .toHaveAttribute("href", "/licenses/lucide.txt");
      await expect.element(iconLicense).toHaveAttribute("rel", "license");

      page
        .getByRole(...named("link", CREDITS_COPY.iconLibrary))
        .element()
        .focus();
      await tabForward();

      await expect.element(iconLicense).toHaveFocus();

      const soundLicense = page.getByRole(
        ...named("link", CREDITS_COPY.soundLicense),
      );

      await expect
        .element(soundLicense)
        .toHaveAttribute("href", "/licenses/sound-effects.txt");

      const packLinks = CREDITS_COPY.soundPacks.map(({ title }) =>
        page
          .getByRole(...named("link", title))
          .element()
          .getAttribute("href"),
      );

      expect(packLinks).toStrictEqual(
        CREDITS_COPY.soundPacks.map(({ href }) => href),
      );

      const soundCredit = page
        .getByRole("paragraph")
        .filter({ has: soundLicense })
        .element().textContent;
      const uncredited = CREDITS_COPY.soundPacks.filter(
        ({ title, author }) => !soundCredit.includes(`${title} by ${author}`),
      );

      expect(uncredited).toStrictEqual([]);
      await expect.element(soundLicense).toHaveAttribute("rel", "license");
    });
  });
});
