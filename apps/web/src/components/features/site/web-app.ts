// For the installed app, the colors and icons a phone shows
// outside the site's pages. The manifest (src/app/manifest.ts) and the root
// layout's metadata read them.

// The page backgrounds of Ivory Vellum
// (src/components/features/appearance/ivory-vellum.css) and Espresso Leather
// (src/components/features/appearance/espresso-leather.css), as rgb() because
// not every browser reads oklch() in a manifest or a theme-color meta tag. The
// light one is behind the splash screen and colors the browser's bar in light
// mode; the dark one colors it in dark mode. web-app-colors.browser.test.tsx
// checks they match the themes.
const APP_COLORS = {
  lightBackground: "rgb(246, 229, 194)",
  darkBackground: "rgb(36, 24, 17)",
} as const;

// The icons in public/icons/: a gold hourglass inside a gear on its ink brown,
// rendered from app-icon.svg there. Each
// keeps its picture inside the middle 80%, so the large one serves as a
// maskable icon too.
const APP_ICONS = {
  small: { src: "/icons/icon-192.png", size: 192 },
  large: { src: "/icons/icon-512.png", size: 512 },
  apple: { src: "/icons/apple-touch-icon.png" },
} as const;

export { APP_COLORS, APP_ICONS };
