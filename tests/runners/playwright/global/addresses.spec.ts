import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";

test.describe("the site's addresses", () => {
  test("old addresses lead to the pages that replaced them", async ({ page, request }) => {
    await open(page, "/timer/setup");
    await expect(page).toHaveURL("/timer");
    await expect(page.getByText(t("timer.idle"))).toBeVisible();

    const library = await request.get("/library?q=fox", { maxRedirects: 0 });
    expect(library.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(library.headers()).toHaveProperty("location", "/goals?q=fox");

    const goal = await request.get("/grimoires/a-goal?from=email", { maxRedirects: 0 });
    expect(goal.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(goal.headers()).toHaveProperty("location", "/goals/a-goal?from=email");

    const [badlands, monsters] = await Promise.all(
      ["/badlands", "/badlands/live"].map((path) => request.get(path, { maxRedirects: 0 })),
    );
    expect(badlands?.headers()).toHaveProperty("location", "/fight");
    expect(monsters?.headers()).toHaveProperty("location", "/fight/live");

    const review = await request.get("/review", { maxRedirects: 0 });
    expect(review.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(review.headers()).toHaveProperty("location", "/");

    const newGoal = await request.get("/goals/new", { maxRedirects: 0 });
    expect(newGoal.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(newGoal.headers()).toHaveProperty("location", "/goals");

    const signUp = await request.get("/signup?next=%2Fsettings", { maxRedirects: 0 });
    expect(signUp.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(signUp.headers()).toHaveProperty("location", "/login?next=%2Fsettings");
  });

  test("the old address of a collection leads to its goal", async ({ account, page, testData }) => {
    const goal = await testData.goal("Garden");
    const { tasks } = await startingPassages(account.id, goal.id);
    await logIn(page, account);

    await open(page, goalPath(goal.id, tasks.id));

    await expect(page).toHaveURL(goalPath(goal.id));
    await expect(page.getByRole(...named("heading", goal.name, { level: 1 }))).toBeVisible();
  });

  test("an unknown address answers 404, with the site's header and panel", async ({
    account,
    page,
  }) => {
    await logIn(page, account);

    const missing = await open(page, "/no-such-page");

    expect(missing?.status()).toBe(HTTP_STATUS.notFound);
    await expect(
      page.getByRole("main").getByRole(...named("heading", t("problems.notFoundHeading"))),
    ).toBeVisible();
    await expect(page.getByRole("banner")).toContainText(t("sitePanel.placesLabel"));
  });
});
