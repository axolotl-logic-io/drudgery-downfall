import { permanentRedirect } from "next/navigation";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";

export default function TimerSetupPage(): never {
  permanentRedirect(TIMER_PATH);
}
