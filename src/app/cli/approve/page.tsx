import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { CliAccess } from "@/client/features/accounts/cli-access.tsx";
import { CliApprovalForm } from "@/client/features/accounts/cli-approval-form.tsx";
import { SignInPanel } from "@/client/features/accounts/sign-in-panel.tsx";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readCliApproval } from "@/server/features/cli/cli-approval-reads.ts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("cli.approveTitle") }) };
}

export default async function CliApprovePage(): Promise<JSX.Element> {
  const t = await getTranslations();
  const user = await requireUser();
  const approval = await readCliApproval(user.id);
  if (approval === undefined) {
    return (
      <SignInPanel intro={t("cli.nothingWaiting")}>
        <p>{t("cli.nothingWaitingNext")}</p>
      </SignInPanel>
    );
  }
  const { signedQuery, permissions } = approval;
  return (
    <SignInPanel intro={t("cli.approveIntro")}>
      <CliAccess email={user.email} permissions={permissions} />
      <CliApprovalForm signedQuery={signedQuery} />
    </SignInPanel>
  );
}
