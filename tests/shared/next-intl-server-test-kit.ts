import { t } from "./site-text.ts";

// next-intl's own server module works only in React Server Components.
function getTranslations(): Promise<typeof t> {
  return Promise.resolve(t);
}

export { getTranslations };
