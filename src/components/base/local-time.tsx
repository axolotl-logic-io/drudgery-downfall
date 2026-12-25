"use client";

import type { JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { formatTime, type TimeDetail } from "@/components/base/time-format.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";

const SERVER_TIME_ZONE = "UTC";

const TIME_CLASS = "font-body tabular-nums whitespace-nowrap";

function LocalTime({
  dateTime,
  detail,
}: {
  readonly dateTime: Date;
  readonly detail: TimeDetail;
}): JSX.Element {
  const isHydrated = useIsHydrated();
  if (!isHydrated) {
    return (
      <time
        className={mergeClasses("invisible", TIME_CLASS)}
        data-settling=""
        dateTime={dateTime.toISOString()}
      >
        {formatTime(dateTime, detail, SERVER_TIME_ZONE)}
      </time>
    );
  }
  return (
    <time className={TIME_CLASS} dateTime={dateTime.toISOString()}>
      {formatTime(dateTime, detail, undefined)}
    </time>
  );
}

export { LocalTime };
