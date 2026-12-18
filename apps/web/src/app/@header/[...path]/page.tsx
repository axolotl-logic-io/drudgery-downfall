import type { JSX } from "react";
import { HeaderLinksAt } from "@/server/views/site/header-links.tsx";
import { parseParagraphTarget } from "@/shared/presentation/essays/paragraph.ts";

export default async function DestinationHeaderSlot({
  params,
  searchParams,
}: PageProps<"/[...path]">): Promise<JSX.Element> {
  const [{ path }, { section, paragraph, after, inside, export: exporting }] =
    await Promise.all([params, searchParams]);
  return (
    <HeaderLinksAt
      path={path}
      section={section}
      showEssaySettings={
        exporting !== "1" &&
        parseParagraphTarget(paragraph, after, inside) === undefined
      }
    />
  );
}
