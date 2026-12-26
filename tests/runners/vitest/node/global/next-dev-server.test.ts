import { describe, expect, test } from "vitest";
import { withDevelopmentServer } from "#tests/runners/vitest/shared/dev-server-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { DEV_SERVER_TEST_TIMEOUT_MS } from "#tests/shared/test-timeouts.mts";
import { HTTP_STATUS } from "@/server/constants/http-status.ts";

const PUBLIC_FILE = "/icons/favicon.svg";

describe("next dev", () => {
  test.for(["localhost", "127.0.0.1"])(
    "the development server on %s serves public files and the sign-in page without a file change",
    { timeout: DEV_SERVER_TEST_TIMEOUT_MS },
    async (hostname, { signal }) => {
      await withDevelopmentServer(
        { hostname, signal },
        async (origin): Promise<void> => {
          const response = await fetch(`${origin}${PUBLIC_FILE}`, {
            signal,
          });

          expect(response.ok).toBe(true);

          const login = await fetch(`${origin}/login`, {
            redirect: "manual",
            signal,
          });

          expect(login.status).toBe(HTTP_STATUS.ok);

          expect(await login.text()).toContain(`>${t("login.send")}</button>`);
        },
      );
    },
  );
});
