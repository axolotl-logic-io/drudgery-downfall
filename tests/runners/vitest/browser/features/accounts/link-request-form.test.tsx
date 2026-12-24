import type { ComponentProps } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";

const EMAIL = "mabel@example.com";

describe("the form that asks for a sign-in link", () => {
  test.for<{
    readonly outcome: string;
    readonly answer: Exclude<LinkRequestState, { kind: "idle" }>;
  }>([
    {
      outcome: "is sent",
      answer: { kind: "sent", message: LOGIN_COPY.checkEmail, email: EMAIL },
    },
    {
      outcome: "is refused",
      answer: {
        kind: "invalid",
        field: "email",
        message: LOGIN_COPY.needsEmail,
        email: EMAIL,
      },
    },
    {
      outcome: "fails",
      answer: { kind: "error", message: LOGIN_COPY.sendFailed, email: EMAIL },
    },
  ])(
    "its button keeps focus while the request runs and once it $outcome",
    async ({ answer }) => {
      const action = vi.fn<ComponentProps<typeof LinkRequestForm>["action"]>();
      const request = holdAction(action);
      await render(<LinkRequestForm action={action} words={LOGIN_COPY} />);
      const send = page.getByRole(...named("button", LOGIN_COPY.send));
      await page
        .getByRole(...named("textbox", LOGIN_COPY.emailLabel))
        .fill(EMAIL);
      await send.click();
      await request.called;

      await expect.element(page.getByText(LOGIN_COPY.sending)).toBeVisible();
      await expect.element(send).toHaveFocus();

      await userEvent.keyboard("{Enter}");
      request.answer(answer);

      await expect.element(page.getByText(answer.message)).toBeVisible();
      await expect.element(send).toHaveFocus();
      expect(action).toHaveBeenCalledTimes(1);
    },
  );
});
