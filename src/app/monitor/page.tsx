import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { readMonitor } from "@/server/features/streaks/monitor-reads.ts";
import { MonitorPage } from "@/web/features/streaks/monitor-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("monitor.heading"));
}

export default async function Page(): Promise<JSX.Element> {
  const { id } = await requireUser();
  return <MonitorPage items={await readMonitor(id)} />;
}
