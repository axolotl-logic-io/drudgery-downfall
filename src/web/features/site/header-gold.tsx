"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { STORE_PATH } from "@/shared/constants/routes.ts";
import { Icon } from "@/web/base/icon.tsx";
import { formatCount } from "@/web/shared/utils/count.ts";

/** The trail with the reader's gold after it. The gold keeps clear of the panel tabs instead. */
function HeaderGold({
  gold,
  children,
}: {
  readonly gold: number;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <div className="flex min-w-0 flex-1 [--trail-end:--spacing(2)]">{children}</div>
      <Link
        aria-label={t("potions.gold", { gold })}
        className="me-(--trail-end) flex min-h-target shrink-0 items-center gap-1.5 rounded-control px-1.5 font-semibold text-experience hover:underline hover:underline-offset-4"
        href={STORE_PATH}
      >
        <Icon name="coins" />
        {formatCount(gold)}
        <span className="max-sm:hidden">{t("potions.goldUnit")}</span>
      </Link>
    </>
  );
}

export { HeaderGold };
