import type { Metadata } from "next";
import type { JSX } from "react";
import { Badlands } from "@/components/features/fights/badlands.tsx";
import { FIGHTS_COPY } from "@/copy/fights.ts";
import { pageTitle } from "@/copy/site.ts";
import { requireUser } from "@/server/auth/current-user.ts";
import { readBadlands } from "@/server/views/fights/badlands.ts";

export const metadata: Metadata = { title: pageTitle(FIGHTS_COPY.badlands) };
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
