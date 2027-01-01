import { siteHtml } from "#tests/runners/vitest/server/shared/page-html-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import GoalPage from "@/app/goals/[goalId]/page.tsx";
import { PageNotFound } from "@/web/features/site/page-not-found.tsx";

async function isGoalPageNotFound(goalId: string): Promise<boolean> {
  const page = await GoalPage({
    params: Promise.resolve({ goalId }),
    searchParams: Promise.resolve({}),
  });
  const html = siteHtml(page);
  const missing = siteHtml(<PageNotFound message={t("problems.cases.not-found")} />);
  return html === missing;
}

export { isGoalPageNotFound };
