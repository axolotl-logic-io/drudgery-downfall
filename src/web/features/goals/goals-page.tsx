import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { answerInvitationAction } from "@/actions/features/goals/membership-actions.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";
import type { GoalsProps } from "@/shared/features/goals/goals-view.ts";
import { Alert } from "@/web/base/form-message.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { Goals } from "@/web/features/goals/goals.tsx";
import { PendingGoals } from "@/web/features/goals/pending-goals.tsx";

function GoalsPage({
  pending,
  zoteroOutcome,
  ...goals
}: GoalsProps & {
  readonly pending: readonly PendingGoal[];
  readonly zoteroOutcome: ZoteroOutcome | undefined;
}): JSX.Element {
  const t = useTranslations();
  return (
    <PageWorkspace gap={4}>
      {zoteroOutcome === "failed" && <Alert>{t("zotero.setup.requestEnded")}</Alert>}
      {zoteroOutcome === "site-fault" && <Alert>{t("zotero.setup.connectFault")}</Alert>}
      <PendingGoals answerAction={answerInvitationAction} goals={pending} />
      <Goals {...goals} />
    </PageWorkspace>
  );
}

export { GoalsPage };
