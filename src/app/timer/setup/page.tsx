import { permanentRedirect } from "next/navigation";
import { TIMER_PATH } from "@/shared/constants/timer.ts";

export default function TimerSetupPage(): never {
  permanentRedirect(TIMER_PATH);
}
