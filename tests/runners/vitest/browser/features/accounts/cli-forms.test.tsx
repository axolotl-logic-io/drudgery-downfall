import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  answerCliAction,
  approveDeviceAction,
} from "@/actions/features/accounts/cli-actions.ts";
import { CliApprovalForm } from "@/client/features/accounts/cli-approval-form.tsx";
import { CliDeviceForm } from "@/client/features/accounts/cli-device-form.tsx";
import {
  CLI_ANSWER_FIELD,
  CLI_ANSWERS,
  CLI_APPROVAL_MINUTES,
  CLI_CODE_FIELD,
  CLI_REQUEST_FIELD,
} from "@/shared/constants/cli.ts";
import { button } from "./account-form-test-kit.ts";

const DROPPED = new TypeError("Failed to fetch");
const REQUEST = "client_id=drudgery-cli";
const CODE = "ABCD-2345";

function codeField(): Locator {
  return page.getByRole(...named("textbox", t("cli.deviceCode")));
}

describe(CliApprovalForm, () => {
  test.for([
    { name: t("cli.approve"), answer: CLI_ANSWERS.approve },
    { name: t("cli.decline"), answer: CLI_ANSWERS.decline },
  ])("$name sends its answer with the request", async ({ name, answer }) => {
    const sent = holdAction(vi.mocked(answerCliAction));
    await renderInSite(<CliApprovalForm signedQuery={REQUEST} />);
    await button(name).click();
    const [, form] = await sent.called;

    expect(form.get(CLI_REQUEST_FIELD)).toBe(REQUEST);
    expect(form.get(CLI_ANSWER_FIELD)).toBe(answer);

    sent.answer({ kind: "idle" });
  });

  test("says when the answer couldn't be saved, and can be used again", async () => {
    vi.mocked(answerCliAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(<CliApprovalForm signedQuery={REQUEST} />);
    await button(t("cli.approve")).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("cli.approveFailed"));
    await expect.element(button(t("cli.approve"))).toBeEnabled();
  });
});

describe(CliDeviceForm, () => {
  test("sends the code, and says that the command line is signed in", async () => {
    const sent = holdAction(vi.mocked(approveDeviceAction));
    await renderInSite(<CliDeviceForm />);
    await codeField().fill(CODE);
    await button(t("cli.approve")).click();
    const [, form] = await sent.called;

    expect(form.get(CLI_CODE_FIELD)).toBe(CODE);

    sent.answer({ kind: "saved" });
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(t("cli.deviceApproved"));
    await expect.element(codeField()).not.toBeInTheDocument();
  });

  test("keeps a refused code in the field, which says what is wrong", async () => {
    vi.mocked(approveDeviceAction).mockResolvedValueOnce({
      kind: "invalid",
      message: t("cli.deviceCodeUnknown"),
    });
    await renderInSite(<CliDeviceForm />);
    await codeField().fill(CODE);
    await button(t("cli.approve")).click();

    await expect
      .poll(() => fieldState(codeField()))
      .toStrictEqual(
        refusedField(
          CODE,
          `${t("cli.deviceCodeHint", { minutes: CLI_APPROVAL_MINUTES })} ${t("cli.deviceCodeUnknown")}`,
        ),
      );
    await expect.element(codeField()).toHaveFocus();
  });

  test("keeps the code when no answer comes", async () => {
    vi.mocked(approveDeviceAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(<CliDeviceForm />);
    await codeField().fill(CODE);
    await button(t("cli.approve")).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(t("cli.approveFailed"));
    await expect.element(codeField()).toHaveValue(CODE);
  });
});
