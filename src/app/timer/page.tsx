import type { Metadata } from "next";
import { connection } from "next/server";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { OwnTimer } from "@/web/features/timer/own-timer.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("timer.heading"));
}

export default async function TimerPage(): Promise<JSX.Element> {
  await connection();
  return <OwnTimer renderedAt={systemNowMs()} />;
}
