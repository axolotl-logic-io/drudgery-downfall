import { ROOT } from "../src/cli/base/repository-root.mts";

// next-intl's own server module works only in React Server Components.
const NEXT_INTL_SERVER = {
  find: /^next-intl\/server$/u,
  replacement: `${ROOT}/.storybook/next-intl-server.ts`,
};

export { NEXT_INTL_SERVER };
