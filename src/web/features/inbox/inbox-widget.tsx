import type { Translate } from "@/i18n/translate.ts";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import type { InboxChoices } from "@/web/features/inbox/inbox.tsx";
import { UnsnoozeButton } from "@/web/features/inbox/inbox-items.tsx";
import type { Widget } from "@/web/features/pins/widget-pins.tsx";

/** The same widget on Home and on the Fight page, where people read its name as "Menu". */
function inboxWidget(t: Translate, { moveGoals, taskPassages }: InboxChoices): Widget {
  return {
    name: t("home.widgets.inbox.name"),
    type: t("home.widgets.inbox.type"),
    shows: t("home.widgets.inbox.shows"),
    icon: "list-task",
    body: <HomeInbox moveGoals={moveGoals} taskPassages={taskPassages} />,
    detail: <UnsnoozeButton />,
  };
}

export { inboxWidget };
