// The mode query value that asks for the Focus Timer.
const TIMER_ONLY_VALUE = "focus";

// Whether a mode query asks for the Focus Timer, which hides the site header
// and trail. The timer pages and the header read it from the same query.
export function isTimerFocus(mode: string | string[] | undefined): boolean {
  return mode === TIMER_ONLY_VALUE;
}
