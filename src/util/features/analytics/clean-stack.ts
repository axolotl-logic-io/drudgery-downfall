import { ERROR_STACK_MAX } from "@/constants/features/analytics/analytics.ts";
import { routePattern } from "@/util/features/analytics/route-pattern.ts";

const POSITION: string = String.raw`:\d+:\d+`;
const CALLER: string = String.raw`[\w$.<>[\]#*/ ]*`;
const CHROMIUM_FRAME: RegExp = new RegExp(
  String.raw`^\s*at (?:(?<caller>${CALLER}) \()?(?<place>[^\s()]+)(?<position>${POSITION})\)?$`,
  "u",
);
const OTHER_BROWSER_FRAME: RegExp = new RegExp(
  String.raw`^(?<caller>${CALLER})@(?<place>[^\s()]+)(?<position>${POSITION})$`,
  "u",
);

const AFTER_PATH = /[?#]/u;
const WEB_ADDRESS = /^https?:/u;
const SITE_CODE = "/_next/";

function cleanPlace(place: string): string {
  const [address = ""] = place.split(AFTER_PATH, 1);
  if (!WEB_ADDRESS.test(address)) {
    return address;
  }
  if (!URL.canParse(address)) {
    return "";
  }
  const { pathname } = new URL(address);
  return pathname.startsWith(SITE_CODE) ? pathname : routePattern(pathname);
}

function cleanFrame(line: string): string | undefined {
  const frame = (CHROMIUM_FRAME.exec(line) ?? OTHER_BROWSER_FRAME.exec(line))
    ?.groups;
  if (frame === undefined) {
    return undefined;
  }
  const { caller = "", place = "", position = "" } = frame;
  const name = caller.trim() === "" ? "" : `${caller.trim()} `;
  return `at ${name}(${cleanPlace(place)}${position})`;
}

// A stack starts with the error's message, which can hold what someone wrote.
// Only the lines that name a place in the code stay.
function cleanStack(
  stack: string,
  message: string,
  max: number = ERROR_STACK_MAX,
): string {
  const frames = message === "" ? stack : stack.replaceAll(message, "");
  return frames
    .split("\n")
    .map(cleanFrame)
    .filter((frame) => frame !== undefined)
    .join("\n")
    .slice(0, max);
}

export { cleanStack };
