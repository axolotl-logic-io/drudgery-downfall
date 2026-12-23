import type { Metadata } from "next";
import type { JSX } from "react";
import { Badlands } from "@/components/features/fights/badlands.tsx";
import { readBadlands } from "@/components/features/fights/badlands-reads.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { pageTitle } from "@/copy/shared/site.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";

export const metadata: Metadata = { title: pageTitle(FIGHTS_COPY.badlands) };
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
