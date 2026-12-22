"use client";

import Link from "next/link";
import { type JSX, useId } from "react";
import {
  FinderLink,
  FinderRow,
} from "@/components/features/grimoires/finder-results.tsx";
import type { GrimoireSearchMatch } from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireMarks } from "@/components/features/grimoires/grimoire-marks.tsx";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { Card, CardBody } from "@/components/ui/card.tsx";
import { FolioSection } from "@/components/ui/folio-section.tsx";
import { Notice } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { SearchHighlight } from "@/components/ui/search-highlight.tsx";
import { SectionHead } from "@/components/ui/section-head.tsx";
import { Stack } from "@/components/ui/stack.tsx";
import { Heading } from "@/components/ui/typography.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/grimoires-page.ts";
import type { GrimoireListEntry } from "@/domain/grimoires/grimoire-list.ts";
import { grimoirePath } from "@/shared/paths/grimoire-path.ts";

function GrimoireSearchResults({
  query,
  entries,
  matches,
}: {
  readonly query: string;
  readonly entries: readonly GrimoireListEntry[];
  readonly matches: readonly GrimoireSearchMatch[];
}): JSX.Element {
  const nameHits = entries.filter(({ quest }) =>
    quest.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  const grimoiresHeadingId = useId();
  const passagesHeadingId = useId();
  const matchHits = matches.reduce(
    (count, match) => count + match.matches.length,
    0,
  );
  return (
    <Stack as="section" aria-label={GRIMOIRES_PAGE_COPY.results} gap={4}>
      {nameHits.length === 0 && matches.length === 0 && (
        <Notice>{GRIMOIRES_PAGE_COPY.noMatches}</Notice>
      )}
      {nameHits.length > 0 && (
        <FolioSection aria-labelledby={grimoiresHeadingId}>
          <SectionHead
            id={grimoiresHeadingId}
            title={GRIMOIRES_PAGE_COPY.grimoires}
            detail={GRIMOIRES_PAGE_COPY.pinCount(nameHits.length)}
          />
          <Card as="div">
            <CardBody padding="dense">
              <ul aria-label={GRIMOIRES_PAGE_COPY.grimoires}>
                {nameHits.map((entry) => (
                  <FinderRow key={entry.quest.id} compact={true}>
                    <GrimoireSeal quest={entry.quest} />
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <FinderLink
                        href={grimoirePath(entry.quest.id)}
                        compact={true}
                      >
                        <SearchHighlight
                          text={entry.quest.name}
                          query={query}
                        />
                      </FinderLink>
                      <GrimoireMarks entry={entry} />
                    </div>
                  </FinderRow>
                ))}
              </ul>
            </CardBody>
          </Card>
        </FolioSection>
      )}
      {matches.length > 0 && (
        <FolioSection aria-labelledby={passagesHeadingId}>
          <SectionHead
            id={passagesHeadingId}
            title={GRIMOIRES_PAGE_COPY.passageMatches}
            detail={
              <>
                {GRIMOIRES_PAGE_COPY.passageCount(matches.length)}
                {GRIMOIRES_PAGE_COPY.separator}
                {GRIMOIRES_PAGE_COPY.matchCount(matchHits)}
              </>
            }
          />
          {matches.map(
            ({
              quest,
              listId,
              passage,
              folio,
              matches: ids,
              tallies,
              moveGrimoires,
            }) => {
              const name = passage?.name ?? folio?.list.name;
              if (name === undefined) {
                return null;
              }
              return (
                <Card key={listId}>
                  <CardBody padding="dense">
                    <Heading as="h3" size="group">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <GrimoireSeal quest={quest} />
                        <Link
                          className="inline-flex min-h-target items-center hover:underline"
                          href={grimoirePath(quest.id)}
                        >
                          {quest.name}
                        </Link>
                        <Icon name="chevron-right" />
                        <Link
                          className="inline-flex min-h-target items-center wrap-anywhere hover:underline"
                          href={grimoirePath(quest.id, listId)}
                        >
                          <SearchHighlight text={name} query={query} />
                        </Link>
                      </span>
                    </Heading>
                    {folio !== undefined && (
                      <EditablePassage
                        key={listId}
                        view="matches"
                        query={query}
                        matches={ids}
                        questId={quest.id}
                        list={folio.list}
                        contents={folio.contents}
                        tallies={tallies}
                        moveGrimoires={moveGrimoires}
                      />
                    )}
                  </CardBody>
                </Card>
              );
            },
          )}
        </FolioSection>
      )}
    </Stack>
  );
}

export { GrimoireSearchResults };
