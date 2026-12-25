import type { ComponentProps } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";

const EMAIL = "mabel@example.com";

describe("the form that asks for a sign-in link", () => {
  test.for<{
    readonly outcome: string;
    readonly answer: Exclude<LinkRequestState, { kind: "idle" }>;
  }>([
    {
      outcome: "is sent",
      answer: {
        kind: "sent",
        message: t("login.checkEmail", { minutes: SIGN_IN_LINK_MINUTES }),
        email: EMAIL,
      },
    },
    {
      outcome: "is refused",
      answer: {
        kind: "invalid",
        field: "email",
        message: t("login.needsEmail"),
        email: EMAIL,
      },
    },
    {
      outcome: "fails",
      answer: { kind: "error", message: t("login.sendFailed"), email: EMAIL },
    },
  ])(
    "its button keeps focus while the request runs and once it $outcome",
    async ({ answer }) => {
      const action = vi.fn<ComponentProps<typeof LinkRequestForm>["action"]>();
      const request = holdAction(action);
      await render(<LinkRequestForm action={action} />);
      const send = page.getByRole(...named("button", t("login.send")));
      await page
        .getByRole(...named("textbox", t("login.emailLabel")))
        .fill(EMAIL);
      await send.click();
      await request.called;

      await expect.element(page.getByText(t("login.sending"))).toBeVisible();
      await expect.element(send).toHaveFocus();

      await userEvent.keyboard("{Enter}");
      request.answer(answer);

      await expect.element(page.getByText(answer.message)).toBeVisible();
      await expect.element(send).toHaveFocus();
      expect(action).toHaveBeenCalledTimes(1);
    },
  );
});
