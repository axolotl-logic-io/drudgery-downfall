import type { JSX } from "react";
import { HeaderLinksAt } from "@/components/features/site/header-links.tsx";
import { parseParagraphTarget } from "@/shared/domain/essays/paragraph.ts";
import {
  isTimerFocus,
  TIMER_MODE_PARAM,
} from "@/shared/domain/timer/schedule.ts";

export default async function DestinationHeaderSlot({
  params,
  searchParams,
}: PageProps<"/[...path]">): Promise<JSX.Element> {
  const [{ path }, query] = await Promise.all([params, searchParams]);
  const { section, paragraph, after, inside, export: exporting } = query;
  return (
    <HeaderLinksAt
      path={path}
      section={section}
      timerFocus={isTimerFocus(query[TIMER_MODE_PARAM])}
      exporting={exporting === "1"}
      showEssaySettings={
        exporting !== "1" &&
        parseParagraphTarget(paragraph, after, inside) === undefined
      }
    />
  );
}
