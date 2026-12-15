"use client";

import type { Route } from "next";
import type { JSX } from "react";
import type { PinChanger } from "@/components/passage-summary.ts";
import { PinnedPassageCard } from "@/components/pinned-passage-card.tsx";
import type { outlineSummary } from "@/essays/outline.ts";
import type { Passage } from "@/passages/passage-store.ts";
import { ESSAY_COPY } from "@/ui/copy/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/ui/copy/grimoire-overview.ts";

// The topics' names, each keyed by its name and how many topics before it
// share that name, as names can repeat.
function keyedTopics(
  topics: readonly string[],
): { readonly key: string; readonly topic: string }[] {
  const seen = new Map<string, number>();
  return topics.map((topic) => {
    const before = seen.get(topic) ?? 0;
    seen.set(topic, before + 1);
    return { key: `${before}:${topic}`, topic };
  });
}

// A pinned essay on the quest's Overview: its heading row, with its word
// count, and the names of its outline's top topics, in order.
function EssayPassageSection({
  list,
  href,
  essay,
  onPin,
}: {
  readonly list: Passage;
  readonly href: Route;
  readonly essay: ReturnType<typeof outlineSummary>;
  readonly onPin: PinChanger;
}): JSX.Element {
  return (
    <PinnedPassageCard
      list={list}
      href={href}
      size={ESSAY_COPY.words(essay.words)}
      onPin={onPin}
    >
      {essay.topics.length > 0 && (
        <ol
          aria-label={GRIMOIRE_OVERVIEW_COPY.pinned.topics}
          className="wrap-anywhere list-decimal space-y-1 py-2 ps-6 text-muted text-sm marker:text-muted"
        >
          {keyedTopics(essay.topics).map(({ key, topic }) => (
            <li key={key}>{topic}</li>
          ))}
        </ol>
      )}
    </PinnedPassageCard>
  );
}

export { EssayPassageSection };
