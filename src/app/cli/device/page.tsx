import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readCliPermissions } from "@/server/features/cli/cli-approval-reads.ts";
import { CliDevicePage } from "@/web/features/accounts/cli-device-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("cli.deviceTitle"));
}

export default async function Page(): Promise<JSX.Element> {
  const user = await requireUser();
  return <CliDevicePage email={user.email} permissions={await readCliPermissions(user.id)} />;
}
