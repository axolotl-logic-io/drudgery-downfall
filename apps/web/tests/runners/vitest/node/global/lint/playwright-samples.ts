// Lines the lint examples of several Playwright rules share.

const PLAYWRIGHT_IMPORT = 'import type { Page } from "@playwright/test";';

function waitFor(method: string, argument = ""): string {
  return `page.${method}(${argument});`;
}

export { PLAYWRIGHT_IMPORT, waitFor };
