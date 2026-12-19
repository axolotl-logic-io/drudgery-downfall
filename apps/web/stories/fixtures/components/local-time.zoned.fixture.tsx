import type { JSX } from "react";
import { LocalTime } from "@/client/shared/local-time.tsx";

const INSTANT = new Date("2026-10-13T00:16:00Z");
function localTimeFixture(detail: "day" | "minute"): JSX.Element {
  return <LocalTime dateTime={INSTANT} detail={detail} />;
}

export { INSTANT, localTimeFixture };
