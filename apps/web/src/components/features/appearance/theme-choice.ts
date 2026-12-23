// The document renders the theme saved in the browser's cookie. With none
// saved, it names no theme, and theme-variants.css follows the device's light
// or dark setting. The Site panel updates the document and cookie together.

import {
  DEFAULT_THEME,
  findTheme,
  THEMES,
  type Theme,
} from "@/components/features/appearance/themes.ts";
import { SECONDS_PER_DAY } from "@/constants/shared/time.ts";
import { sharedTimerAccount } from "@/util/features/timer/shared-timer-path.ts";

const COOKIE_NAME = "theme";
const TIMER_THEME_PARAM = "theme";
const GLOBAL_TIMER_PATH = /^\/timer\/[^/]+\/[^/]+\/0+$/u;
const APPEARANCE_PREFERENCE_PATH = "/api/appearance";
const DAYS_PER_YEAR = 365;

// The attribute on <html> (and on each swatch and preview) that the theme
// files select on. While a Timer link shows another theme, the browser's own
// stays in the preferred attribute.
const THEME_ATTRIBUTE = "data-theme";
const PREFERRED_THEME_ATTRIBUTE = "data-preferred-theme";
// The preferred attribute's value when the browser has no saved theme.
const DEVICE_PREFERENCE = "device";
const DARK_DEVICE = "(prefers-color-scheme: dark)";

function setAppliedTheme(element: Element, theme: Theme | undefined): void {
  if (theme === undefined) {
    element.removeAttribute(THEME_ATTRIBUTE);
  } else {
    element.setAttribute(THEME_ATTRIBUTE, theme);
  }
}

// The attributes for a saved theme, or for none (undefined).
function themeAttributes(
  theme: Theme | undefined,
  override?: Theme,
): {
  readonly [THEME_ATTRIBUTE]?: Theme;
  readonly [PREFERRED_THEME_ATTRIBUTE]?: Theme | typeof DEVICE_PREFERENCE;
} {
  if (override !== undefined) {
    return {
      [THEME_ATTRIBUTE]: override,
      [PREFERRED_THEME_ATTRIBUTE]: theme ?? DEVICE_PREFERENCE,
    };
  }
  if (theme === undefined) {
    return {};
  }
  return { [THEME_ATTRIBUTE]: theme };
}

const DEFAULT_THEME_ATTRIBUTES = themeAttributes(DEFAULT_THEME);

// Each swatch shows its own theme without changing the page's.
const THEME_SWATCHES = THEMES.map((theme) => ({
  theme,
  attributes: themeAttributes(theme),
}));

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
      preferred ?? readAppliedTheme() ?? DEVICE_PREFERENCE,
    );
    setAppliedTheme(root, theme);
  } else if (preferred !== null) {
    root.removeAttribute(PREFERRED_THEME_ATTRIBUTE);
    setAppliedTheme(root, findTheme(preferred));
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
  const saved = findTheme(
    document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(prefix))
      ?.slice(prefix.length),
  );
  if (saved !== undefined) {
    applyThemePreference(saved);
  }
  const { pathname, search } = globalThis.location;
  applyThemeOverride(timerThemeOverride(pathname, new URLSearchParams(search)));
}

// For useThemeChoice: calls onChange whenever the applied theme or the device's
// setting changes, and returns the function that stops it.
function subscribeToThemeChoice(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributeFilter: [THEME_ATTRIBUTE, PREFERRED_THEME_ATTRIBUTE],
  });
  const darkDevice = globalThis.matchMedia(DARK_DEVICE);
  darkDevice.addEventListener("change", onChange);
  return (): void => {
    observer.disconnect();
    darkDevice.removeEventListener("change", onChange);
  };
}

// The theme the document names, or undefined while it follows the device.
function readAppliedTheme(): Theme | undefined {
  return findTheme(document.documentElement.getAttribute(THEME_ATTRIBUTE));
}

// The theme that matches the device's light or dark setting.
function readDeviceTheme(): Theme {
  if (globalThis.matchMedia(DARK_DEVICE).matches) {
    return "dark";
  }
  return "light";
}

// The browser's own theme, even while a Timer link shows another: the saved
// one, or the device's.
function readPreferredTheme(): Theme {
  const root = document.documentElement;
  const preferred =
    root.getAttribute(PREFERRED_THEME_ATTRIBUTE) ??
    root.getAttribute(THEME_ATTRIBUTE);
  return findTheme(preferred) ?? readDeviceTheme();
}

export {
  APPEARANCE_PREFERENCE_PATH,
  applySavedThemeChoice,
  applyThemeOverride,
  applyThemePreference,
  COOKIE_NAME as THEME_COOKIE_NAME,
  DEFAULT_THEME_ATTRIBUTES,
  parseTimerTheme,
  readAppliedTheme,
  readPreferredTheme,
  subscribeToThemeChoice,
  THEME_ATTRIBUTE,
  THEME_SWATCHES,
  TIMER_THEME_PARAM,
  themeAttributes,
  themeCookieHeader,
  timerThemeOverride,
};
