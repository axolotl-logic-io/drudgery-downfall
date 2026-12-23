// The document renders the theme saved in the browser's cookie. The Site
// panel updates the document and cookie together.

import {
  DEFAULT_THEME,
  findTheme,
  THEME_TIMER_FACES,
  THEMES,
  type Theme,
  type TimerFaceKind,
} from "@/components/features/appearance/themes.ts";
import { SECONDS_PER_DAY } from "@/constants/shared/time.ts";
import { sharedTimerAccount } from "@/util/features/timer/shared-timer-path.ts";

const COOKIE_NAME = "theme";
const TIMER_THEME_PARAM = "theme";
const GLOBAL_TIMER_PATH = /^\/timer\/[^/]+\/[^/]+\/0+$/u;
const APPEARANCE_PREFERENCE_PATH = "/api/appearance";
const DAYS_PER_YEAR = 365;

// The attributes on <html> (and on each swatch and preview) that the theme
// files and timer-dial variant select on. While a Timer link shows another
// theme, the browser's own stays in the preferred attribute.
const THEME_ATTRIBUTE = "data-theme";
const TIMER_FACE_ATTRIBUTE = "data-timer-face";
const PREFERRED_THEME_ATTRIBUTE = "data-preferred-theme";

function setAppliedTheme(element: Element, theme: Theme): void {
  element.setAttribute(THEME_ATTRIBUTE, theme);
  element.setAttribute(TIMER_FACE_ATTRIBUTE, THEME_TIMER_FACES[theme]);
}

function themeAttributes(
  theme: Theme,
  override?: Theme,
): {
  readonly [THEME_ATTRIBUTE]: Theme;
  readonly [TIMER_FACE_ATTRIBUTE]: TimerFaceKind;
  readonly [PREFERRED_THEME_ATTRIBUTE]?: Theme;
} {
  if (override !== undefined) {
    return {
      [THEME_ATTRIBUTE]: override,
      [TIMER_FACE_ATTRIBUTE]: THEME_TIMER_FACES[override],
      [PREFERRED_THEME_ATTRIBUTE]: theme,
    };
  }
  return {
    [THEME_ATTRIBUTE]: theme,
    [TIMER_FACE_ATTRIBUTE]: THEME_TIMER_FACES[theme],
  };
}

const DEFAULT_THEME_ATTRIBUTES = themeAttributes(DEFAULT_THEME);

// Each swatch shows its own theme without changing the page's.
const THEME_SWATCHES = THEMES.map((theme) => ({
  theme,
  attributes: themeAttributes(theme),
}));

function parseThemeCookie(value: string | undefined): Theme {
  return findTheme(value) ?? DEFAULT_THEME;
}

function applyThemePreference(theme: Theme): void {
  const root = document.documentElement;
  if (root.hasAttribute(PREFERRED_THEME_ATTRIBUTE)) {
    root.setAttribute(PREFERRED_THEME_ATTRIBUTE, theme);
    return;
  }
  setAppliedTheme(root, theme);
}

function parseTimerTheme(
  raw: string | readonly string[] | null | undefined,
): Theme | undefined {
  if (typeof raw === "string" || raw === null || raw === undefined) {
    return findTheme(raw);
  }
  return findTheme(raw[0]);
}

function timerThemeOverride(
  pathname: string,
  search: Pick<URLSearchParams, "get">,
): Theme | undefined {
  if (
    !GLOBAL_TIMER_PATH.test(pathname) &&
    sharedTimerAccount(pathname) === undefined
  ) {
    return undefined;
  }
  return parseTimerTheme(search.get(TIMER_THEME_PARAM));
}

// While a Timer link sets the visible theme, the document keeps the
// browser's preference so leaving the link can restore it.
function applyThemeOverride(theme: Theme | undefined): void {
  const root = document.documentElement;
  const preferred = root.getAttribute(PREFERRED_THEME_ATTRIBUTE);
  if (theme !== undefined) {
    root.setAttribute(
      PREFERRED_THEME_ATTRIBUTE,
      preferred ?? readAppliedTheme() ?? DEFAULT_THEME,
    );
    setAppliedTheme(root, theme);
  } else if (preferred !== null) {
    root.removeAttribute(PREFERRED_THEME_ATTRIBUTE);
    setAppliedTheme(root, findTheme(preferred) ?? DEFAULT_THEME);
  }
}

// The Set-Cookie header that saves a theme for a year. Over HTTPS, the
// browser sends the cookie back only over HTTPS.
function themeCookieHeader(theme: Theme, isHttps: boolean): string {
  const maxAge = DAYS_PER_YEAR * SECONDS_PER_DAY;
  const cookie = `${COOKIE_NAME}=${theme}; Path=/; SameSite=Lax; Max-Age=${maxAge}`;
  if (isHttps) {
    return `${cookie}; Secure`;
  }
  return cookie;
}

// A client-rendered error recovery can start with a fresh document.
function applySavedThemeChoice(): void {
  const prefix = `${COOKIE_NAME}=`;
  const saved = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(prefix))
    ?.slice(prefix.length);
  if (saved !== undefined) {
    applyThemePreference(parseThemeCookie(saved));
  }
  const { pathname, search } = globalThis.location;
  applyThemeOverride(timerThemeOverride(pathname, new URLSearchParams(search)));
}

// For useThemeChoice: calls onChange whenever the applied theme changes, and
// returns the function that stops it.
function subscribeToThemeChoice(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributeFilter: [THEME_ATTRIBUTE, PREFERRED_THEME_ATTRIBUTE],
  });
  return (): void => {
    observer.disconnect();
  };
}

// The theme the page shows, unchecked.
function readAppliedTheme(): string | null {
  return document.documentElement.getAttribute(THEME_ATTRIBUTE);
}

// The browser's own theme, even while a Timer link shows another.
function readPreferredTheme(): string | null {
  return (
    document.documentElement.getAttribute(PREFERRED_THEME_ATTRIBUTE) ??
    readAppliedTheme()
  );
}

export {
  APPEARANCE_PREFERENCE_PATH,
  applySavedThemeChoice,
  applyThemeOverride,
  applyThemePreference,
  COOKIE_NAME as THEME_COOKIE_NAME,
  DEFAULT_THEME_ATTRIBUTES,
  parseThemeCookie,
  parseTimerTheme,
  readAppliedTheme,
  readPreferredTheme,
  subscribeToThemeChoice,
  THEME_ATTRIBUTE,
  THEME_SWATCHES,
  TIMER_FACE_ATTRIBUTE,
  TIMER_THEME_PARAM,
  themeAttributes,
  themeCookieHeader,
  timerThemeOverride,
};
