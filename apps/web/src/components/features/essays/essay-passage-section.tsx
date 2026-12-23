"use client";

import type { Route } from "next";
import type { JSX } from "react";
import { EmptyText } from "@/components/base/form-message.tsx";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import { PinnedPassageCard } from "@/components/features/passages/pinned-passage-card.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { outlineSummary } from "@/util/features/essays/outline.ts";

// The sections' names, each keyed by its name and how many sections before it
// share that name, as names can repeat.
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

// A pinned essay on the grimoire's Overview: its heading row, with its word
// count, and the names of its outline's top sections, in order.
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
  return (
    <PinnedPassageCard
      passage={passage}
      href={href}
      size={ESSAY_COPY.words(essay.words)}
      onPin={onPin}
    >
      {essay.sections.length === 0 && essay.paragraphs === 0 && (
        <EmptyText className="my-2">{ESSAY_COPY.pinnedEmpty}</EmptyText>
      )}
      {essay.sections.length > 0 && (
        <ol
          aria-label={GRIMOIRE_OVERVIEW_COPY.pinned.sections}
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
