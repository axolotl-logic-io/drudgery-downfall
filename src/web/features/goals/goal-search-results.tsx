"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { GoalSearch, PassageMatch } from "@/domain/features/goals/goal-search.ts";
import { CONTENT_OF, LIST_PASSAGE_KIND, type Passage } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Card, CardBody } from "@/web/base/card.tsx";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { SearchHighlight } from "@/web/base/search-highlight.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { FinderLink, FinderRow } from "@/web/features/goals/finder-results.tsx";
import { GoalMarks } from "@/web/features/goals/goal-marks.tsx";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";
import { EditablePassage } from "@/web/features/passages/editable-passage.tsx";
import { itemWords, passageName } from "@/web/features/passages/item-words.ts";

/** Counts the habits, tasks and tallies that match, and leaves out a kind with none. */
function matchCounts(t: Translate, passages: readonly PassageMatch[]): string {
  return LIST_PASSAGE_KIND.options
    .flatMap((kind) => {
      const count = passages
        .filter(({ passage }) => passage.type === kind)
        .reduce((sum, { matches }) => sum + matches.length, 0);
      return count === 0 ? [] : [t(`${itemWords(kind)}.taskCount`, { count })];
    })
    .join(t("goalsPage.separator"));
}

/** An essay or a Zotero List links to its page. The items of a collection are on the goal's page. */
function MatchName({
  goalId,
  passage,
  query,
}: {
  readonly goalId: GoalId;
  readonly passage: Passage;
  readonly query: string;
}): JSX.Element {
  const t = useTranslations();
  const name = <SearchHighlight text={passageName(t, passage)} query={query} />;
  if (CONTENT_OF[passage.type] === "list") {
    return <span className="wrap-anywhere">{name}</span>;
  }
  return (
    <Link
      className="inline-flex min-h-target items-center wrap-anywhere hover:underline"
      href={goalPath(goalId, passage.id)}
    >
      {name}
    </Link>
  );
}

function GoalSearchResults({
  query,
  found,
}: {
  readonly query: string;
  readonly found: GoalSearch;
}): JSX.Element {
  const t = useTranslations();
  const { goals, passages } = found;
  const goalsHeadingId = useId();
  const passagesHeadingId = useId();
  return (
    <Stack as="section" aria-label={t("goalsPage.results")} gap={4}>
      {goals.length > 0 && (
        <FolioSection aria-labelledby={goalsHeadingId}>
          <SectionHead
            id={goalsHeadingId}
            title={t("goalsPage.goals")}
            detail={t("goalsPage.goalCount", {
              count: goals.length,
            })}
          />
          <Card as="div">
            <CardBody>
              <ul aria-label={t("goalsPage.goals")}>
                {goals.map(({ goal, resting }) => (
                  <FinderRow key={goal.id}>
                    <GoalSeal goal={goal} />
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <FinderLink href={goalPath(goal.id)}>
                        <SearchHighlight text={goal.name} query={query} />
                      </FinderLink>
                      <GoalMarks goal={goal} resting={resting} />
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
            title={t("goalsPage.passageMatches")}
            detail={matchCounts(t, passages)}
          />
          {passages.map(({ goal, passage, matches, contents, tallies, moveGoals }) => (
            <Card key={passage.id}>
              <CardBody>
                <Heading as="h3" size="group">
                  <span className="flex flex-wrap items-center gap-x-2">
                    <GoalSeal goal={goal} />
                    <Link
                      className="inline-flex min-h-target items-center hover:underline"
                      href={goalPath(goal.id)}
                    >
                      {goal.name}
                    </Link>
                    <Icon name="chevron-right" />
                    <MatchName goalId={goal.id} passage={passage} query={query} />
                  </span>
                </Heading>
                {matches.length > 0 && (
                  <EditablePassage
                    view="matches"
                    query={query}
                    matches={matches}
                    goalId={goal.id}
                    passage={passage}
                    contents={contents}
                    tallies={tallies}
                    moveGoals={moveGoals}
                  />
                )}
              </CardBody>
            </Card>
          ))}
        </FolioSection>
      )}
    </Stack>
  );
}

export { GoalSearchResults };
