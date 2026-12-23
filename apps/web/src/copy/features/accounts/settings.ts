import { pageTitle } from "@/copy/shared/site.ts";

// The Settings page, and its link in the site panel.
const SETTINGS_COPY = {
  title: pageTitle("Settings"),
  headerLink: "Settings",
  heading: "Settings",
  security: "Security",
  appearance: "Appearance",
} as const;

export { SETTINGS_COPY };
