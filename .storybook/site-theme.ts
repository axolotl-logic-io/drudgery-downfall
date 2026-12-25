import { create, type ThemeVars } from "storybook/theming/create";

// Storybook calculates shades from these, so they can't be CSS variables. They
// match the colors in src/components/features/appearance/theme.css.
const BACKGROUND = "rgb(33, 23, 26)";
const SURFACE = "rgb(37, 29, 32)";
const SIDEBAR_SURFACE = "rgb(42, 33, 36)";
const SECONDARY_SURFACE = "rgb(58, 42, 46)";
const FIELD = "rgb(24, 19, 21)";
const FOREGROUND = "rgb(238, 228, 210)";
const MUTED = "rgb(206, 192, 166)";
const LINE = "rgb(172, 150, 108)";
const PRIMARY = "rgb(208, 180, 122)";
const ON_PRIMARY = "rgb(38, 30, 20)";

const SITE_THEME: ThemeVars = create({
  base: "dark",
  brandTitle: "Drudgery’s Downfall",
  colorPrimary: PRIMARY,
  colorSecondary: PRIMARY,
  appBg: SIDEBAR_SURFACE,
  appContentBg: SURFACE,
  appPreviewBg: BACKGROUND,
  appHoverBg: SECONDARY_SURFACE,
  appBorderColor: "rgba(172, 150, 108, 0.35)",
  textColor: FOREGROUND,
  textInverseColor: ON_PRIMARY,
  textMutedColor: MUTED,
  barBg: SIDEBAR_SURFACE,
  barTextColor: MUTED,
  barHoverColor: PRIMARY,
  barSelectedColor: PRIMARY,
  buttonBg: SECONDARY_SURFACE,
  buttonBorder: LINE,
  booleanBg: FIELD,
  booleanSelectedBg: SECONDARY_SURFACE,
  inputBg: FIELD,
  inputBorder: LINE,
  inputTextColor: FOREGROUND,
});

// The page's own background shows behind each story, as on the site.
const DOCS_THEME: ThemeVars = { ...SITE_THEME, appContentBg: "transparent" };

export { DOCS_THEME, SITE_THEME };
