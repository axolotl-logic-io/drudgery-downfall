import localFont from "next/font/local";

const sourceSerif = localFont({
  src: "./fonts/source-serif-4/source-serif-4-latin-wght-normal.woff2",
  weight: "200 900",
  style: "normal",
  display: "swap",
  // theme-font-fallback.css declares it. Next writes the name without quotes,
  // so no word in it can start with a digit.
  adjustFontFallback: false,
  fallback: ["Source Serif Fallback"],
  variable: "--typeface-source-serif-4",
  preload: false,
});

const jetBrainsMono = localFont({
  src: "./fonts/jetbrains-mono/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  style: "normal",
  display: "swap",
  variable: "--typeface-jetbrains-mono",
  preload: false,
});

const fell = localFont({
  src: "./fonts/im-fell-english/im-fell-english-latin-400-normal.woff2",
  weight: "400",
  style: "normal",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  variable: "--typeface-im-fell-english",
  preload: false,
});

const fellItalic = localFont({
  src: "./fonts/im-fell-english/im-fell-english-latin-400-italic.woff2",
  weight: "400",
  style: "italic",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  variable: "--typeface-im-fell-english-italic",
  preload: false,
});

const cormorant = localFont({
  src: "./fonts/cormorant-garamond/cormorant-garamond-latin-wght-normal.woff2",
  weight: "300 700",
  style: "normal",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  variable: "--typeface-cormorant-garamond",
  preload: false,
});

const THEME_FONT_VARIABLES = [
  fell.variable,
  fellItalic.variable,
  cormorant.variable,
  sourceSerif.variable,
  jetBrainsMono.variable,
].join(" ");

export { THEME_FONT_VARIABLES };
