import type { JSX } from "react";
import { HeaderLinksAt } from "@/components/features/site/header-links.tsx";
import { TIMER_MODE_PARAM } from "@/constants/features/timer/timer.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";

export default async function DestinationHeaderSlot({
  params,
  searchParams,
}: PageProps<"/[...path]">): Promise<JSX.Element> {
  const [{ path }, query] = await Promise.all([params, searchParams]);
  return (
    <HeaderLinksAt
      path={path}
      query={query}
      timerFocus={isTimerFocus(query[TIMER_MODE_PARAM])}
    />
  );
}
