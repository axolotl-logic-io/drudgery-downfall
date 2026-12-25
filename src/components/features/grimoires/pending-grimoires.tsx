"use client";

import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, type ReactNode, useRef } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TextLink } from "@/components/base/typography.tsx";
import type {
  AnswerInvitation,
  PendingGrimoire,
} from "@/domain/features/grimoires/membership.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import type { Translate } from "@/i18n/translate.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

type InvitationReply = "accept" | "decline";
type OnAnswer = (
  grimoire: PendingGrimoire,
  reply: InvitationReply,
  button: HTMLButtonElement,
) => void;

function PendingRow({
  grimoire,
  busy,
  onAnswer,
}: {
  readonly grimoire: PendingGrimoire;
  readonly busy: boolean;
  readonly onAnswer: OnAnswer;
}): JSX.Element {
  const t = useTranslations();
  function accept(event: MouseEvent<HTMLButtonElement>): void {
    onAnswer(grimoire, "accept", event.currentTarget);
  }
  function decline(event: MouseEvent<HTMLButtonElement>): void {
    onAnswer(grimoire, "decline", event.currentTarget);
  }
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-s-3 border-line border-s-rubric bg-field px-3 py-2 text-sm">
      <SectionLabel>{t("invitations.notice")}</SectionLabel>
      <span className="min-w-0 grow basis-48 wrap-anywhere">
        {t("invitations.invitedBy", { name: grimoire.invitedBy })}{" "}
        <strong>{grimoire.name}</strong>
      </span>
      <span className="flex flex-wrap gap-2">
        <Button
          aria-label={t("invitations.acceptLabel", { name: grimoire.name })}
          busy={busy}
          onClick={accept}
        >
          {t("invitations.accept")}
        </Button>
        <Button
          aria-label={t("invitations.declineLabel", { name: grimoire.name })}
          busy={busy}
          onClick={decline}
          variant="secondary"
        >
          {t("invitations.decline")}
        </Button>
      </span>
    </li>
  );
}

function answered(
  t: Translate,
  grimoire: PendingGrimoire,
  reply: InvitationReply,
): ReactNode {
  if (reply !== "accept") {
    return t("invitations.declined", { name: grimoire.name });
  }
  return (
    <>
      {t("invitations.accepted", { name: grimoire.name })}{" "}
      <TextLink href={grimoirePath(grimoire.grimoireId)}>
        {t("invitations.open")}
      </TextLink>
    </>
  );
}

function PendingGrimoires({
  grimoires,
  answerAction,
}: {
  readonly grimoires: readonly PendingGrimoire[];
  readonly answerAction: AnswerInvitation;
}): JSX.Element {
  const t = useTranslations();
  const { busy, request } = useRequest(t("invitations.unanswered"));
  const notify = useNotification();
  const focusNext = useNextFocus(!busy);
  const headingRef = useRef<HTMLParagraphElement>(null);
  function onAnswer(...[grimoire, reply, button]: Parameters<OnAnswer>): void {
    notify(undefined);
    focusNext(() => (button.isConnected ? button : headingRef.current));
    reportAsyncEventFailure(
      request(() =>
        answerAction({
          grimoireId: grimoire.grimoireId,
          accept: reply === "accept",
        }),
      ).then((isSaved) => {
        if (isSaved) {
          notify(answered(t, grimoire, reply));
        }
      }),
    );
  }
  return (
    <Stack gap={2}>
      <p className="sr-only" ref={headingRef} tabIndex={-1}>
        {t("invitations.label")}
      </p>
      {grimoires.length > 0 && (
        <Stack as="ul" aria-label={t("invitations.label")} gap={2}>
          {grimoires.map((grimoire) => (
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
