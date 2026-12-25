"use client";

import type { Route } from "next";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { EmptyText } from "@/components/base/form-message.tsx";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import { PinnedPassageCard } from "@/components/features/passages/pinned-passage-card.tsx";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { outlineSummary } from "@/util/features/essays/outline.ts";

function keyedSections(
  sections: readonly string[],
): { readonly key: string; readonly section: string }[] {
  const seen = new Map<string, number>();
  return sections.map((section) => {
    const before = seen.get(section) ?? 0;
    seen.set(section, before + 1);
    return { key: `${before}:${section}`, section };
  });
}

function EssayPassageSection({
  passage,
  href,
  essay,
  onPin,
}: {
  readonly passage: Passage;
  readonly href: Route;
  readonly essay: ReturnType<typeof outlineSummary>;
  readonly onPin: PinChanger;
}): JSX.Element {
  const t = useTranslations();
  return (
    <PinnedPassageCard
      passage={passage}
      href={href}
      size={t("essay.words", { count: essay.words })}
      onPin={onPin}
    >
      {essay.sections.length === 0 && essay.paragraphs === 0 && (
        <EmptyText className="my-2">
          {t("essay.pinnedEmpty", {
            paragraph: t("essay.paragraph"),
            section: t("essay.section"),
          })}
        </EmptyText>
      )}
      {essay.sections.length > 0 && (
        <ol
          aria-label={t("grimoireOverview.pinned.sections")}
          className="list-decimal space-y-1 py-2 ps-6 text-sm wrap-anywhere text-muted marker:text-muted"
        >
          {keyedSections(essay.sections).map(({ key, section }) => (
            <li key={key}>{section}</li>
          ))}
        </ol>
      )}
    </PinnedPassageCard>
  );
}

export { EssayPassageSection };
