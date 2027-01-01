import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { Code } from "@/web/base/typography.tsx";
import { CliAccess } from "@/web/features/accounts/cli-access.tsx";
import { CliApprovalForm } from "@/web/features/accounts/cli-approval-form.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

/** Asks whether the CLI can use the account, if it waits for an answer. */
function CliApprovePage({
  email,
  approval,
}: {
  readonly email: string;
  readonly approval:
    | (Pick<ComponentProps<typeof CliAccess>, "permissions"> &
        ComponentProps<typeof CliApprovalForm>)
    | undefined;
}): JSX.Element {
  const t = useTranslations();
  if (approval === undefined) {
    return (
      <SignInPanel intro={t("cli.nothingWaiting")}>
        <p>{t.rich("cli.nothingWaitingNext", { command: (chunks) => <Code>{chunks}</Code> })}</p>
      </SignInPanel>
    );
  }
  return (
    <SignInPanel intro={t("cli.approveIntro")}>
      <CliAccess email={email} permissions={approval.permissions} />
      <CliApprovalForm signedQuery={approval.signedQuery} />
    </SignInPanel>
  );
}

export { CliApprovePage };
