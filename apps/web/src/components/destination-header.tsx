import type { JSX } from "react";
import { z } from "zod";
import { HeaderLinksAt } from "@/components/header-links.tsx";

const SINGLE_VALUE = z.string();

// The header follows the destination’s page and query.
async function DestinationHeader({
  path,
  searchParams,
}: {
  readonly path: readonly string[];
  readonly searchParams: PageProps<"/">["searchParams"];
}): Promise<JSX.Element> {
  const { quest, section } = await searchParams;

  return (
    <HeaderLinksAt
      path={path}
      quest={SINGLE_VALUE.safeParse(quest).data}
      section={SINGLE_VALUE.safeParse(section).data}
    />
  );
}

export { DestinationHeader };
