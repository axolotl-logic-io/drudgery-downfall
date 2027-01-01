"use client";

import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, type ReactNode, useRef } from "react";
import type { AnswerInvitation, PendingGoal } from "@/domain/features/goals/membership.ts";
import type { Translate } from "@/i18n/translate.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { SectionLabel } from "@/web/base/section-label.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { TextLink } from "@/web/base/typography.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

type InvitationReply = "accept" | "decline";
type OnAnswer = (goal: PendingGoal, reply: InvitationReply, button: HTMLButtonElement) => void;

function PendingRow({
  goal,
  busy,
  onAnswer,
}: {
  readonly goal: PendingGoal;
  readonly busy: boolean;
  readonly onAnswer: OnAnswer;
}): JSX.Element {
  const t = useTranslations();
  function accept(event: MouseEvent<HTMLButtonElement>): void {
    onAnswer(goal, "accept", event.currentTarget);
  }
  function decline(event: MouseEvent<HTMLButtonElement>): void {
    onAnswer(goal, "decline", event.currentTarget);
  }
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-s-3 border-line border-s-rubric bg-field px-3 py-2 text-sm">
      <SectionLabel>{t("invitations.notice")}</SectionLabel>
      <span className="min-w-0 grow basis-48 wrap-anywhere">
        {t("invitations.invitedBy", { name: goal.invitedBy })} <strong>{goal.name}</strong>
      </span>
      <span className="flex flex-wrap gap-2">
        <Button
          aria-label={t("invitations.acceptLabel", { name: goal.name })}
          busy={busy}
          onClick={accept}
        >
          {t("invitations.accept")}
        </Button>
        <Button
          aria-label={t("invitations.declineLabel", { name: goal.name })}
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

function answered(t: Translate, goal: PendingGoal, reply: InvitationReply): ReactNode {
  if (reply !== "accept") {
    return t("invitations.declined", { name: goal.name });
  }
  return (
    <>
      {t("invitations.accepted", { name: goal.name })}{" "}
      <TextLink href={goalPath(goal.goalId)}>{t("invitations.open")}</TextLink>
    </>
  );
}

function PendingGoals({
  goals,
  answerAction,
}: {
  readonly goals: readonly PendingGoal[];
  readonly answerAction: AnswerInvitation;
}): JSX.Element {
  const t = useTranslations();
  const { busy, start } = useAction(t("invitations.unanswered"));
  const focusNext = useNextFocus(!busy);
  const headingRef = useRef<HTMLParagraphElement>(null);
  function onAnswer(...[goal, reply, button]: Parameters<OnAnswer>): void {
    focusNext(() => (button.isConnected ? button : headingRef.current));
    start(() => answerAction({ goalId: goal.goalId, accept: reply === "accept" }), {
      notice: { message: answered(t, goal, reply) },
    });
  }
  return (
    <Stack gap={2}>
      <p className="sr-only" ref={headingRef} tabIndex={-1}>
        {t("invitations.label")}
      </p>
      {goals.length > 0 && (
        <Stack as="ul" aria-label={t("invitations.label")} gap={2}>
          {goals.map((goal) => (
            <PendingRow busy={busy} key={goal.goalId} onAnswer={onAnswer} goal={goal} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

export { PendingGoals };
