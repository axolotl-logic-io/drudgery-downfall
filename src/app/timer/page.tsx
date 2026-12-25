import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { OwnTimer } from "@/components/features/timer/own-timer.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("timer.heading") }) };
}

export default function TimerPage(): JSX.Element {
  return <OwnTimer />;
}
