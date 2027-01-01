import { THESIS } from "#storybook/shared/passages.ts";
import { essaySitePage, sitePage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { passageName } from "@/web/features/passages/item-words.ts";
import type { Breadcrumb } from "@/web/features/site/breadcrumb.ts";

type Decorator = ReturnType<typeof sitePage>;

const GOALS: Breadcrumb = { label: t("goalsPage.name"), href: GOALS_PATH };
const GOAL: Breadcrumb = { label: THESIS.name, href: goalPath(THESIS.id) };

/** The page of a part of the goal, such as a collection or its members. */
function goalPartPage(label: string): Decorator {
  return sitePage(GOALS, GOAL, { label });
}

function passagePage(passage: Passage): Decorator {
  return goalPartPage(passageName(t, passage));
}

function itemPage(passage: Passage, item: Task): Decorator {
  const collection = { label: passageName(t, passage), href: goalPath(THESIS.id, passage.id) };
  return sitePage(GOALS, GOAL, collection, { label: item.text });
}

/** An essay's page, or a page below it. */
function essayPage(essay: Passage, below?: string): Decorator {
  const label = passageName(t, essay);
  return below === undefined
    ? essaySitePage(GOALS, GOAL, { label })
    : essaySitePage(GOALS, GOAL, { label, href: goalPath(THESIS.id, essay.id) }, { label: below });
}

export { essayPage, GOALS, goalPartPage, itemPage, passagePage };
