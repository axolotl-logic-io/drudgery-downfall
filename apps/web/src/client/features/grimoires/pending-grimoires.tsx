"use client";

import { type JSX, type ReactNode, useCallback, useRef, useState } from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import { SectionLabel } from "@/shared/presentation/ui/section-label.tsx";
import { TextLink } from "@/shared/presentation/ui/typography.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { AnswerInvitation } from "@/shared/contracts/grimoires/membership.ts";
import type { PendingGrimoire } from "@/server/writes/grimoires/membership-store.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { grimoirePath } from "@/shared/domain/routes.ts";
import { PENDING_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";

// One invitation as a notice: who invited the user to which quest, with
// Accept and Decline.
function PendingRow({
  quest,
  busy,
  onAnswer,
}: {
  readonly quest: PendingGrimoire;
  readonly busy: boolean;
  readonly onAnswer: (quest: PendingGrimoire, accept: boolean) => void;
}): JSX.Element {
  const accept = useCallback((): void => {
    onAnswer(quest, true);
  }, [onAnswer, quest]);
  const decline = useCallback((): void => {
    onAnswer(quest, false);
  }, [onAnswer, quest]);
  let invited: ReactNode = PENDING_COPY.invited;
  if (quest.invitedBy !== undefined) {
    invited = PENDING_COPY.invitedBy(quest.invitedBy);
  }
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-line border-s-(--rubric) border-s-3 bg-field px-3 py-2 text-sm">
      <SectionLabel>{PENDING_COPY.notice}</SectionLabel>
      <span className="wrap-anywhere min-w-0 grow basis-48">
        {invited} <strong>{quest.name}</strong>
      </span>
      <span className="flex flex-wrap gap-2">
        <Button
          aria-label={PENDING_COPY.acceptLabel(quest.name)}
          busy={busy}
          disabled={busy}
          onClick={accept}
        >
          {PENDING_COPY.accept}
        </Button>
        <Button
          aria-label={PENDING_COPY.declineLabel(quest.name)}
          busy={busy}
          disabled={busy}
          onClick={decline}
          variant="secondary"
        >
          {PENDING_COPY.decline}
        </Button>
      </span>
    </li>
  );
}

// The quests the user is invited to and hasn't accepted, as notices at
// the top of Quests, each with Accept and Decline. Answering one leaves
// the others pending. Its notice goes with the answer, so focus moves to
// the list's hidden heading, and the notification says what happened, with
// a link to a joined quest. An invitation found to be gone, withdrawn or
// answered elsewhere, goes too.
function PendingGrimoires({
  quests,
  answer,
}: {
  readonly quests: readonly PendingGrimoire[];
  readonly answer: AnswerInvitation;
}): JSX.Element {
  const [settled, setSettled] = useState<ReadonlySet<GrimoireId>>(
    () => new Set(),
  );
  const shown = quests.filter(({ questId }) => !settled.has(questId));
  const [busy, setBusy] = useState(false);
  const notify = useNotification();
  const headingRef = useRef<HTMLParagraphElement>(null);
  const onAnswer = useCallback(
    (quest: PendingGrimoire, accept: boolean): void => {
      setBusy(true);
      notify(undefined);
      answer({ questId: quest.questId, accept })
        .then((result) => {
          setSettled((before) => new Set(before).add(quest.questId));
          if (result.kind === "failed") {
            notify(PENDING_COPY.failed, { error: true });
            return;
          }
          if (accept) {
            notify(
              <>
                {PENDING_COPY.accepted(
                  quest.name,
                  GRIMOIRE_STATUS_COPY.labels[quest.status],
                )}{" "}
                <TextLink href={grimoirePath(quest.questId)}>
                  {PENDING_COPY.open}
                </TextLink>
              </>,
            );
          } else {
            notify(PENDING_COPY.declined(quest.name));
          }
        })
        .catch(() => {
          notify(PENDING_COPY.failed, {
            error: true,
          });
        })
        .finally(() => {
          setBusy(false);
          // The answered row is gone, or its buttons were disabled.
          headingRef.current?.focus();
        });
    },
    [answer, notify],
  );
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="sr-only" ref={headingRef} tabIndex={-1}>
        {PENDING_COPY.label}
      </p>
      {shown.length > 0 && (
        <ul aria-label={PENDING_COPY.label} className="flex flex-col gap-2">
          {shown.map((quest) => (
            <PendingRow
              busy={busy}
              key={quest.questId}
              onAnswer={onAnswer}
              quest={quest}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export { PendingGrimoires };
