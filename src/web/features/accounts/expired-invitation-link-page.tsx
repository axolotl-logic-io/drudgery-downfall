import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { INVITATION_LINK_LIFETIME_DAYS } from "@/shared/constants/goals.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import {
  ExpiredLinkPanel,
  type ExpiredLinkProps,
} from "@/web/features/accounts/expired-link-panel.tsx";

function ExpiredInvitationLinkPage(props: ExpiredLinkProps): JSX.Element {
  const t = useTranslations();
  return (
    <ExpiredLinkPanel intro={t("linkPage.expiredInvitation")} {...props}>
      {t.rich("linkPage.expiredInvitationNext", {
        days: INVITATION_LINK_LIFETIME_DAYS,
        goals: (chunks) => <TextLink href={GOALS_PATH}>{chunks}</TextLink>,
      })}
    </ExpiredLinkPanel>
  );
}

export { ExpiredInvitationLinkPage };
