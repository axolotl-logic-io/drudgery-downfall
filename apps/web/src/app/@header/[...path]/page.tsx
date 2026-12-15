import type { JSX } from "react";
import { HeaderLinksAt } from "@/components/header-links.tsx";

export default async function DestinationHeaderSlot({
  params,
  searchParams,
}: PageProps<"/[...path]">): Promise<JSX.Element> {
  const [{ path }, { section }] = await Promise.all([params, searchParams]);
  return <HeaderLinksAt path={path} section={section} />;
}
