import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { Card } from "@/web/base/card.tsx";
import { MonsterMedallion } from "@/web/features/fights/monster-details.tsx";

function CurrentSkirmish({
  skirmish: { code, monster },
}: {
  readonly skirmish: SkirmishInProgress;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Card as="div" className="flex flex-wrap items-center gap-3 px-4 py-3">
      <MonsterMedallion monster={monster} />
      <p className="min-w-0 flex-1 basis-60">{t("skirmish.current", { monster: monster.name })}</p>
      <Link href={skirmishPath(code)} {...buttonAppearance({ className: "max-sm:w-full" })}>
        {t("skirmish.return")}
      </Link>
    </Card>
  );
}

export { CurrentSkirmish };
