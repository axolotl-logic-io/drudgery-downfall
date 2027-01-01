"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useEffect, useState, useTransition } from "react";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import type { GoalsBrowsing, GoalsProps } from "@/shared/features/goals/goals-view.ts";
import { FormStatus } from "@/web/base/form-message.tsx";
import { SearchField } from "@/web/base/search-field.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { GoalSearchResults } from "@/web/features/goals/goal-search-results.tsx";
import { GoalsBrowse } from "@/web/features/goals/goals-browse.tsx";
import { PassageArrival } from "@/web/features/passages/passage-arrival.tsx";

const SEARCH_DELAY_MS = 250;

interface FieldState {
  readonly shown: string;
  readonly asked: string;
  readonly draft?: string | undefined;
}

function GoalsContent({
  browsing,
  found,
  query,
  search,
}: GoalsProps & {
  readonly search: string;
}): JSX.Element {
  const t = useTranslations();
  const [browsed, setBrowsed] = useState<GoalsBrowsing | undefined>(browsing);
  if (browsing !== undefined && browsing !== browsed) {
    setBrowsed(browsing);
  }
  let status: string | undefined;
  let isLoading = false;
  let content: ReactNode = null;
  if (search !== "") {
    if (query !== search || found === undefined) {
      status = t("goalsPage.searching");
      isLoading = true;
    } else if (found.goals.length === 0 && found.passages.length === 0) {
      status = t("goalsPage.noMatches");
    } else {
      content = <GoalSearchResults found={found} query={search} />;
    }
  } else if (browsed === undefined) {
    status = t("goalsPage.loading");
    isLoading = true;
  } else {
    content = (
      <GoalsBrowse entries={browsed.entries} savedPins={browsed.pins} folios={browsed.folios} />
    );
  }
  return (
    <>
      <FormStatus icon={isLoading ? "more" : "search"}>{status}</FormStatus>
      {content}
    </>
  );
}

function Goals({ browsing, found, query }: GoalsProps): JSX.Element {
  const t = useTranslations();
  const router = useRouter();
  const [{ shown, asked, draft }, setField] = useState<FieldState>({
    shown: query,
    asked: query,
  });
  const [, startSearch] = useTransition();
  if (query !== shown) {
    const kept: string | undefined = query === asked ? draft : undefined;
    setField({ shown: query, asked: query, draft: kept });
  }
  function write(text: string): void {
    setField((current) => ({ ...current, draft: text }));
  }
  const value = draft ?? query;
  const search = value.trim();
  useEffect((): (() => void) | undefined => {
    if (search === query) {
      return undefined;
    }
    const timer = setTimeout(() => {
      let href: string = GOALS_PATH;
      if (search !== "") {
        href += `?q=${encodeURIComponent(search)}`;
      }
      setField((current) => ({ ...current, asked: search }));
      startSearch(() => {
        router.replace(href, { scroll: false });
      });
    }, SEARCH_DELAY_MS);
    return (): void => {
      clearTimeout(timer);
    };
  }, [query, router, search]);
  return (
    <Stack gap={6}>
      <PassageArrival />
      <SearchField
        variant="raised"
        label={t("goalsPage.search")}
        value={value}
        onValueChange={write}
      />
      <GoalsContent browsing={browsing} found={found} query={query} search={search} />
    </Stack>
  );
}

export { Goals };
