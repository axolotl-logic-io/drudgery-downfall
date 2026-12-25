"use client";

import Link from "next/link";
import { type JSX, useId } from "react";
import { Card, CardBody } from "@/components/base/card.tsx";
import { FolioSection } from "@/components/base/folio-section.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { SearchHighlight } from "@/components/base/search-highlight.tsx";
import { SectionHead } from "@/components/base/section-head.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import {
  FinderLink,
  FinderRow,
} from "@/components/features/grimoires/finder-results.tsx";
import { GrimoireMarks } from "@/components/features/grimoires/grimoire-marks.tsx";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import { EditablePassage } from "@/components/features/passages/editable-passage.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type {
  GrimoireSearch,
  PassageMatch,
} from "@/domain/features/grimoires/grimoire-search.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

function countMatches(passages: readonly PassageMatch[]): number {
  return passages.reduce((count, { matches }) => count + matches.length, 0);
}

// What a search found. The page says so when that is nothing.
function GrimoireSearchResults({
  query,
  found,
}: {
  readonly query: string;
  readonly found: GrimoireSearch;
}): JSX.Element {
  const { grimoires, passages } = found;
  const grimoiresHeadingId = useId();
  const passagesHeadingId = useId();
  const tallyMatches = countMatches(
    passages.filter(({ passage }) => passage.type === "tally"),
  );
  return (
    <Stack as="section" aria-label={GRIMOIRES_PAGE_COPY.results} gap={4}>
      {grimoires.length > 0 && (
        <FolioSection aria-labelledby={grimoiresHeadingId}>
          <SectionHead
            id={grimoiresHeadingId}
            title={GRIMOIRES_PAGE_COPY.grimoires}
            detail={GRIMOIRES_PAGE_COPY.grimoireCount(grimoires.length)}
          />
          <Card as="div">
            <CardBody>
              <ul aria-label={GRIMOIRES_PAGE_COPY.grimoires}>
                {grimoires.map(({ grimoire, resting }) => (
                  <FinderRow key={grimoire.id}>
                    <GrimoireSeal grimoire={grimoire} />
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <FinderLink href={grimoirePath(grimoire.id)}>
                        <SearchHighlight text={grimoire.name} query={query} />
                      </FinderLink>
                      <GrimoireMarks grimoire={grimoire} resting={resting} />
                    </div>
                  </FinderRow>
                ))}
              </ul>
            </CardBody>
          </Card>
        </FolioSection>
      )}
      {passages.length > 0 && (
        <FolioSection aria-labelledby={passagesHeadingId}>
          <SectionHead
            id={passagesHeadingId}
            title={GRIMOIRES_PAGE_COPY.passageMatches}
            detail={
              <>
                {GRIMOIRES_PAGE_COPY.passageCount(passages.length)}
                {GRIMOIRES_PAGE_COPY.separator}
                {GRIMOIRES_PAGE_COPY.matchCount(
                  countMatches(passages) - tallyMatches,
                  tallyMatches,
                )}
              </>
            }
          />
          {passages.map(
            ({
              grimoire,
              passage,
              matches,
              contents,
              tallies,
              moveGrimoires,
            }) => (
              <Card key={passage.id}>
                <CardBody>
                  <Heading as="h3" size="group">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <GrimoireSeal grimoire={grimoire} />
                      <Link
                        className="inline-flex min-h-target items-center hover:underline"
                        href={grimoirePath(grimoire.id)}
                      >
                        {grimoire.name}
                      </Link>
                      <Icon name="chevron-right" />
                      <Link
                        className="inline-flex min-h-target items-center wrap-anywhere hover:underline"
                        href={grimoirePath(grimoire.id, passage.id)}
                      >
                        <SearchHighlight text={passage.name} query={query} />
                      </Link>
                    </span>
                  </Heading>
                  {matches.length > 0 && (
                    <EditablePassage
                      view="matches"
                      query={query}
                      matches={matches}
                      grimoireId={grimoire.id}
                      passage={passage}
                      contents={contents}
                      tallies={tallies}
                      moveGrimoires={moveGrimoires}
                    />
                  )}
                </CardBody>
              </Card>
            ),
          )}
        </FolioSection>
      )}
    </Stack>
  );
}

export { GrimoireSearchResults };
