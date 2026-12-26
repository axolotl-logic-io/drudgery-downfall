import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { FinderTag } from "@/client/features/grimoires/finder-results.tsx";
import { GrimoireSharingMark } from "@/client/features/grimoires/grimoire-sharing-mark.tsx";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";

function GrimoireMarks({
  grimoire,
  resting = false,
}: {
  readonly grimoire: Pick<Grimoire, "sharing" | "status">;
  readonly resting?: boolean;
}): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <GrimoireSharingMark sharing={grimoire.sharing} />
      {resting === true && <FinderTag>{t("grimoiresPage.resting")}</FinderTag>}
      {grimoire.status === "deleted" && (
        <FinderTag>{t("grimoireStatus.deletedTag")}</FinderTag>
      )}
    </>
  );
}

export { GrimoireMarks };
