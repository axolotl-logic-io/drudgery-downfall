"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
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
import type {
  GrimoireSearch,
  PassageMatch,
} from "@/domain/features/grimoires/grimoire-search.ts";
import type { Translate } from "@/i18n/translate.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

function countMatches(passages: readonly PassageMatch[]): number {
  return passages.reduce((count, { matches }) => count + matches.length, 0);
}

function matchCount(t: Translate, tasks: number, tallies: number): string {
  if (tallies === 0) {
    return t("taskWords.taskCount", { count: tasks });
  }
  if (tasks === 0) {
    return t("tallyWords.taskCount", { count: tallies });
  }
  return t("grimoiresPage.tasksAndTallies", { tasks, tallies });
}

function GrimoireSearchResults({
  query,
  found,
}: {
  readonly query: string;
  readonly found: GrimoireSearch;
}): JSX.Element {
  const t = useTranslations();
  const { grimoires, passages } = found;
  const grimoiresHeadingId = useId();
  const passagesHeadingId = useId();
  const tallyMatches = countMatches(
    passages.filter(({ passage }) => passage.type === "tally"),
  );
  return (
    <Stack as="section" aria-label={t("grimoiresPage.results")} gap={4}>
      {grimoires.length > 0 && (
        <FolioSection aria-labelledby={grimoiresHeadingId}>
          <SectionHead
            id={grimoiresHeadingId}
            title={t("grimoiresPage.grimoires")}
            detail={t("grimoiresPage.grimoireCount", {
              count: grimoires.length,
            })}
          />
          <Card as="div">
            <CardBody>
              <ul aria-label={t("grimoiresPage.grimoires")}>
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
            title={t("grimoiresPage.passageMatches")}
            detail={
              <>
                {t("grimoiresPage.passageCount", { count: passages.length })}
                {t("grimoiresPage.separator")}
                {matchCount(
                  t,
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
