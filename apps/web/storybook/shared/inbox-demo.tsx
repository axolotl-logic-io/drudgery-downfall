import { type JSX, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { Card, CardBody, CardHeader } from "@/components/base/card.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { Inbox } from "@/components/features/inbox/inbox.tsx";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type {
  InboxChange,
  InboxTask,
} from "@/domain/features/inbox/inbox-task.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { awakeTasks, withInboxChange } from "@/rules/features/inbox/inbox.ts";
import { MIDNIGHT } from "./inbox.ts";

// The Inbox in a card like a Home widget's. The story keeps the changes in place
// of the site, and its own button passes midnight, which ends every snooze.
function InboxDemo({
  tasks,
}: {
  readonly tasks: readonly InboxTask[];
}): JSX.Element {
  const [shown, setShown] = useState(tasks);
  const notify = useNotification();
  function change(made: InboxChange, message: string): void {
    setShown(withInboxChange(shown, made));
    notify(message, {
      action: {
        label: PASSAGES_COPY.undo,
        run: (): void => {
          setShown(shown);
          notify(undefined);
        },
      },
    });
  }
  function checkOff({ grimoire, number }: InboxTask): void {
    change(
      { kind: "check-off", grimoireId: grimoire.id, number },
      PASSAGES_COPY.checkedOff,
    );
  }
  function snooze({ grimoire, number, text }: InboxTask): void {
    change(
      { kind: "snooze", grimoireId: grimoire.id, number, snoozed: true },
      INBOX_COPY.snoozed(text),
    );
  }
  function endSnoozes(): void {
    setShown(withInboxChange(shown, { kind: "unsnooze-all" }));
  }
  function unsnoozeAll(): void {
    endSnoozes();
    notify(INBOX_COPY.unsnoozedAll);
  }
  function passMidnight(): void {
    endSnoozes();
    notify(undefined);
  }
  return (
    <Stack gap={4} align="start" className="max-w-xl">
      <Card className="w-full">
        <CardHeader>
          <Icon className="ms-1.5" name="list-task" tone="primary" />
          <Heading as="h3" size="part" className="ms-1 flex-auto">
            <span className="inline-flex min-h-target items-center">
              {INBOX_COPY.heading}
            </span>
          </Heading>
          <span className="me-1.5 text-sm text-muted">
            {HOME_COPY.recurringCount(awakeTasks(shown).length)}
          </span>
        </CardHeader>
        <CardBody>
          <Inbox
            tasks={shown}
            onCheckOff={checkOff}
            onSnooze={snooze}
            onUnsnoozeAll={unsnoozeAll}
          />
        </CardBody>
      </Card>
      <Button variant="link" size="sm" onClick={passMidnight}>
        {MIDNIGHT}
      </Button>
    </Stack>
  );
}

export { InboxDemo };
