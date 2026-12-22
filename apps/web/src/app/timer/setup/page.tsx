import { permanentRedirect } from "next/navigation";
import { TIMER_PATH } from "@/shared/constants/timer.ts";

// The Timer panel starts timers now. Old links to the setup page open the
// Timer page.
export default function TimerSetupPage(): never {
  permanentRedirect(TIMER_PATH);
}
