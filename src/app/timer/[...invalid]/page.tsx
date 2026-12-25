import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { InvalidTimer } from "@/components/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("timer.invalidHeading") }) };
}

export default async function InvalidTimerPage({
  searchParams,
}: PageProps<"/timer/[...invalid]">): Promise<JSX.Element> {
  return (
    <TimerLinkPage query={await searchParams}>
      <InvalidTimer />
    </TimerLinkPage>
  );
}
