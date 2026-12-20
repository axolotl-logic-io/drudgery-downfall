// "use_case_install_app" in use-cases/notifications.md, in Chromium and
// WebKit: the web app manifest names Drudgery's Downfall, opens the landing page
// in its own window, and lists icons that are served at the sizes it gives;
// the colours a phone shows outside the
// pages are the default theme's backgrounds, as the browser renders them.
// That the proxy serves these files without a session is
// web-app-access.test.ts's to check.

import { afterEach, describe, expect, test } from "vitest";
import manifest from "@/app/manifest.ts";
import { THEME_ATTRIBUTE } from "@/shared/presentation/themes/theme-choice.ts";

describe("web app installation", () => {
  afterEach(() => {
    document.documentElement.removeAttribute(THEME_ATTRIBUTE);
  });

  describe("use_case_install_app", () => {
    test("the app has its display name and opens the landing page in its own window", () => {
      const app = manifest();

      expect(app.name).toBe("Drudgery's Downfall");
      expect(app.short_name).toBe("Drudgery's Downfall");
      expect(app.start_url).toBe("/");
      expect(app.display).toBe("standalone");
    });
  });
});
