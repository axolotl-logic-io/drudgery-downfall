import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { OwnTimer } from "@/web/features/timer/own-timer.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("timer.heading"));
}

export default function TimerPage(): JSX.Element {
  return <OwnTimer />;
}
