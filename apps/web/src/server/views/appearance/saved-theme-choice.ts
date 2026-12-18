import { cookies } from "next/headers";
import {
  parseThemeCookie,
  THEME_COOKIE_NAME,
} from "@/shared/presentation/themes/theme-choice.ts";
import type { Theme } from "@/shared/presentation/themes/themes.ts";

// The theme to render in this browser's page.
async function readSavedTheme(): Promise<Theme> {
  return parseThemeCookie((await cookies()).get(THEME_COOKIE_NAME)?.value);
}

export { readSavedTheme };
