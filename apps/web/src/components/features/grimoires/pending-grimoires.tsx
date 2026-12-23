"use client";

import { type JSX, type ReactNode, useCallback, useRef, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TextLink } from "@/components/base/typography.tsx";
import { PENDING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/copy/features/grimoires/grimoire-status.ts";
import type {
  AnswerInvitation,
  PendingGrimoire,
} from "@/domain/features/grimoires/membership.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

type InvitationReply = "accept" | "decline";

// One invitation as a notice: who invited the user to which quest, with
// Accept and Decline.
function PendingRow({
  quest,
  busy,
  onAnswer,
}: {
  readonly quest: PendingGrimoire;
  readonly busy: boolean;
  readonly onAnswer: (quest: PendingGrimoire, reply: InvitationReply) => void;
}): JSX.Element {
  const accept = useCallback((): void => {
    onAnswer(quest, "accept");
  }, [onAnswer, quest]);
  const decline = useCallback((): void => {
    onAnswer(quest, "decline");
  }, [onAnswer, quest]);
  let invited: ReactNode = PENDING_COPY.invited;
  if (quest.invitedBy !== undefined) {
    invited = PENDING_COPY.invitedBy(quest.invitedBy);
  }
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-s-3 border-line border-s-(--rubric) bg-field px-3 py-2 text-sm">
      <SectionLabel>{PENDING_COPY.notice}</SectionLabel>
      <span className="min-w-0 grow basis-48 wrap-anywhere">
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
    (quest: PendingGrimoire, reply: InvitationReply): void => {
      setBusy(true);
      notify(undefined);
      answer({ questId: quest.questId, accept: reply === "accept" })
        .then((result) => {
          setSettled((before) => new Set(before).add(quest.questId));
          if (result.kind === "failed") {
            notify(PENDING_COPY.failed, { error: true });
            return;
          }
          if (reply === "accept") {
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
    <Stack gap={2}>
      <p className="sr-only" ref={headingRef} tabIndex={-1}>
        {PENDING_COPY.label}
      </p>
      {shown.length > 0 && (
        <Stack as="ul" aria-label={PENDING_COPY.label} gap={2}>
          {shown.map((quest) => (
            <PendingRow
              busy={busy}
              key={quest.questId}
              onAnswer={onAnswer}
              quest={quest}
            />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

export { PendingGrimoires };
