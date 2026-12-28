import { describe, expect, test } from "vitest";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { headerBreadcrumbs } from "@/client/features/site/header-breadcrumbs.ts";

describe("the Prioritize page's breadcrumbs", () => {
  test("are only there for an account that has Prioritize on", async () => {
    const id = sampleUserId();

    await expect(
      headerBreadcrumbs({ id, isPrioritizeOn: false }, ["priorities"]),
    ).resolves.toStrictEqual({ breadcrumbs: [] });
    await expect(
      headerBreadcrumbs({ id, isPrioritizeOn: true }, ["priorities"]),
    ).resolves.toStrictEqual({
      breadcrumbs: [
        { label: t("home.heading"), href: "/" },
        { label: t("priorities.heading") },
      ],
    });
  });
});
