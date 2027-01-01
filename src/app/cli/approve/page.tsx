import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readCliApproval } from "@/server/features/cli/cli-approval-reads.ts";
import { CliApprovePage } from "@/web/features/accounts/cli-approve-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("cli.approveTitle"));
}

export default async function Page(): Promise<JSX.Element> {
  const user = await requireUser();
  return <CliApprovePage email={user.email} approval={await readCliApproval(user.id)} />;
}
