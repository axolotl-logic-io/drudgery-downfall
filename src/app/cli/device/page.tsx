import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { CliAccess } from "@/client/features/accounts/cli-access.tsx";
import { CliDeviceForm } from "@/client/features/accounts/cli-device-form.tsx";
import { SignInPanel } from "@/client/features/accounts/sign-in-panel.tsx";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readCliPermissions } from "@/server/features/cli/cli-approval-reads.ts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("cli.deviceTitle") }) };
}

export default async function CliDevicePage(): Promise<JSX.Element> {
  const t = await getTranslations();
  const user = await requireUser();
  const permissions = await readCliPermissions(user.id);
  return (
    <SignInPanel intro={t("cli.deviceIntro")}>
      <CliAccess email={user.email} permissions={permissions} />
      <CliDeviceForm />
    </SignInPanel>
  );
}
