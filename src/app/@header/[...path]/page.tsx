import type { JSX } from "react";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";
import { HeaderAt } from "@/web/features/site/header-at.tsx";

export default async function DestinationHeaderSlot({
  params,
  searchParams,
}: PageProps<"/[...path]">): Promise<JSX.Element> {
  const [{ path }, query] = await Promise.all([params, searchParams]);
  return (
    <HeaderAt
      path={path}
      query={query}
      timerFocus={isTimerFocus(query[TIMER_MODE_PARAM])}
    />
  );
}
