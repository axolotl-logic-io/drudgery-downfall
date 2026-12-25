"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type JSX,
  type ReactNode,
  useEffect,
  useState,
  useTransition,
} from "react";
import { FormStatus } from "@/components/base/form-message.tsx";
import { SearchField } from "@/components/base/search-field.tsx";
import { Stack } from "@/components/base/stack.tsx";
import type {
  GrimoiresBrowsing,
  GrimoiresProps,
} from "@/components/features/grimoires/grimoire-folios.ts";
import { GrimoireSearchResults } from "@/components/features/grimoires/grimoire-search-results.tsx";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";
import { PassageArrival } from "@/components/features/passages/passage-arrival.tsx";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";

const SEARCH_DELAY_MS = 250;

interface FieldState {
  readonly shown: string;
  readonly asked: string;
  readonly draft?: string | undefined;
}

function GrimoiresContent({
  browsing,
  found,
  query,
  search,
}: GrimoiresProps & {
  readonly search: string;
}): JSX.Element {
  const t = useTranslations();
  const [browsed, setBrowsed] = useState<GrimoiresBrowsing | undefined>(
    browsing,
  );
  if (browsing !== undefined && browsing !== browsed) {
    setBrowsed(browsing);
  }
  let status: string | undefined;
  let isLoading = false;
  let content: ReactNode = null;
  if (search !== "") {
    if (query !== search || found === undefined) {
      status = t("grimoiresPage.searching");
      isLoading = true;
    } else if (found.grimoires.length === 0 && found.passages.length === 0) {
      status = t("grimoiresPage.noMatches");
    } else {
      content = <GrimoireSearchResults found={found} query={search} />;
    }
  } else if (browsed === undefined) {
    status = t("grimoiresPage.loading");
    isLoading = true;
  } else {
    content = (
      <GrimoiresBrowse
        entries={browsed.entries}
        savedPins={browsed.pins}
        folios={browsed.folios}
      />
    );
  }
  return (
    <>
      <FormStatus icon={isLoading ? "more" : "search"}>{status}</FormStatus>
      {content}
    </>
  );
}

function Grimoires({ browsing, found, query }: GrimoiresProps): JSX.Element {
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
      let href: string = GRIMOIRES_PATH;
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
        label={t("grimoiresPage.search")}
        value={value}
        onValueChange={write}
      />
      <GrimoiresContent
        browsing={browsing}
        found={found}
        query={query}
        search={search}
      />
    </Stack>
  );
}

export { Grimoires };
