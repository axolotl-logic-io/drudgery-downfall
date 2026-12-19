import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import SignInPage from "@/app/login/page.tsx";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import { named } from "../../../support/stable/named.ts";

vi.mock(import("@/actions/accounts/request-sign-in-link.ts"), () => ({
  requestSignInLinkAction:
    vi.fn<
      typeof import("@/actions/accounts/request-sign-in-link.ts").requestSignInLinkAction
    >(),
}));

describe("sign-in page", () => {
  test("new users can reach sign-up from the login page", {
    tags: ["navigation-context"],
  }, async () => {
    await render(<SignInPage />);

    await expect
      .element(page.getByText(LOGIN_COPY.signUpPrompt, { exact: false }))
      .toBeVisible();
    await expect
      .element(page.getByRole(...named("link", LOGIN_COPY.signUpLink)))
      .toHaveAttribute("href", "/signup");
  });
});
