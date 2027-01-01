import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { licenseLink, sourceLink } from "@/web/features/site/credit-links.tsx";

function MonsterArtCredit(): JSX.Element {
  const t = useTranslations();
  return (
    <p className="mt-2 border-t border-line-row pt-2 text-xs text-muted">
      {t.rich("fights.artCredit", {
        source: sourceLink("https://game-icons.net"),
        license: licenseLink("monster-art.txt"),
      })}
    </p>
  );
}

export { MonsterArtCredit };
