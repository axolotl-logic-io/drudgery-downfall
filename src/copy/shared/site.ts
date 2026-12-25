const SITE_NAME = "Drudgery's Downfall";

function pageTitle(page: string): string {
  return `${page} · ${SITE_NAME}`;
}

const SITE_COPY = {
  breadcrumbSeparator: "/",
  breadcrumbs: "Breadcrumbs",
  closeNotification: "Dismiss notification",
  loading: "Loading page…",
  name: SITE_NAME,
  tagline: "Work through your own grimoires and ideas.",
} as const;

const SITE_PANEL_COPY = {
  title: "Site panel",
  close: "Close site panel",
  placesLabel: "Places",
  youLabel: "You",
} as const;

const EMAIL_SENDER_COPY = {
  name: "Vellum",
} as const;

export { EMAIL_SENDER_COPY, pageTitle, SITE_COPY, SITE_PANEL_COPY };
