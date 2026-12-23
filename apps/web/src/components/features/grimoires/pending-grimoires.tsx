"use client";

import {
  type JSX,
  type MouseEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TextLink } from "@/components/base/typography.tsx";
import { PENDING_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type {
  AnswerInvitation,
  PendingGrimoire,
} from "@/domain/features/grimoires/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

type InvitationReply = "accept" | "decline";
type OnAnswer = (
  grimoire: PendingGrimoire,
  reply: InvitationReply,
  button: HTMLButtonElement,
) => void;

// One invitation as a notice: who invited the user to which grimoire, with
// Accept and Decline.
function PendingRow({
  grimoire,
  busy,
  onAnswer,
}: {
  readonly grimoire: PendingGrimoire;
  readonly busy: boolean;
  readonly onAnswer: OnAnswer;
}): JSX.Element {
  function accept(event: MouseEvent<HTMLButtonElement>): void {
    onAnswer(grimoire, "accept", event.currentTarget);
  }
  function decline(event: MouseEvent<HTMLButtonElement>): void {
    onAnswer(grimoire, "decline", event.currentTarget);
  }
  const invited: ReactNode =
    grimoire.invitedBy === undefined
      ? PENDING_COPY.invited
      : PENDING_COPY.invitedBy(grimoire.invitedBy);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-s-3 border-line border-s-(--rubric) bg-field px-3 py-2 text-sm">
      <SectionLabel>{PENDING_COPY.notice}</SectionLabel>
      <span className="min-w-0 grow basis-48 wrap-anywhere">
        {invited} <strong>{grimoire.name}</strong>
      </span>
      <span className="flex flex-wrap gap-2">
        <Button
          aria-label={PENDING_COPY.acceptLabel(grimoire.name)}
          busy={busy}
          onClick={accept}
        >
          {PENDING_COPY.accept}
        </Button>
        <Button
          aria-label={PENDING_COPY.declineLabel(grimoire.name)}
          busy={busy}
          onClick={decline}
          variant="secondary"
        >
          {PENDING_COPY.decline}
        </Button>
      </span>
    </li>
  );
}

function answered(
  grimoire: PendingGrimoire,
  reply: InvitationReply,
): ReactNode {
  if (reply !== "accept") {
    return PENDING_COPY.declined(grimoire.name);
  }
  return (
    <>
      {PENDING_COPY.accepted(grimoire.name)}{" "}
      <TextLink href={grimoirePath(grimoire.grimoireId)}>
        {PENDING_COPY.open}
      </TextLink>
    </>
  );
}

// The grimoires the user is invited to and hasn't accepted, as notices at the
// top of Grimoires, each with Accept and Decline. Answering one leaves the
// others pending. Its notice goes with the answer, so focus moves to the list's
// hidden heading, and the notification says what happened, with a link to a
// joined grimoire. An invitation found to be gone, withdrawn or answered
// elsewhere, goes too. One that couldn't be answered stays.
function PendingGrimoires({
  grimoires,
  answerAction,
}: {
  readonly grimoires: readonly PendingGrimoire[];
  readonly answerAction: AnswerInvitation;
}): JSX.Element {
  const [settled, setSettled] = useState<ReadonlySet<GrimoireId>>(
    () => new Set(),
  );
  const shown = grimoires.filter(({ grimoireId }) => !settled.has(grimoireId));
  const { busy, request } = useRequest(PENDING_COPY.unanswered);
  const notify = useNotification();
  const focusNext = useNextFocus(!busy);
  const headingRef = useRef<HTMLParagraphElement>(null);
  function onAnswer(...[grimoire, reply, button]: Parameters<OnAnswer>): void {
    notify(undefined);
    // The answered row is gone with its buttons. A row that couldn't be
    // answered is still there.
    focusNext(() => (button.isConnected ? button : headingRef.current));
    reportAsyncEventFailure(
      request(async (): Promise<ActionResult> => {
        const result = await answerAction({
          grimoireId: grimoire.grimoireId,
          accept: reply === "accept",
        });
        if (result.kind === "saved" || result.isGone === true) {
          setSettled((before) => new Set(before).add(grimoire.grimoireId));
        }
        return result;
      }).then((isSaved) => {
        if (isSaved) {
          notify(answered(grimoire, reply));
        }
      }),
    );
  }
  return (
    <Stack gap={2}>
      <p className="sr-only" ref={headingRef} tabIndex={-1}>
        {PENDING_COPY.label}
      </p>
      {shown.length > 0 && (
        <Stack as="ul" aria-label={PENDING_COPY.label} gap={2}>
          {shown.map((grimoire) => (
            <PendingRow
              busy={busy}
              key={grimoire.grimoireId}
              onAnswer={onAnswer}
              grimoire={grimoire}
            />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

export { PendingGrimoires };
