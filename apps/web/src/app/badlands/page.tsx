import type { Metadata } from "next";
import type { JSX } from "react";
import { requireUser } from "@/auth/current-user.ts";
import { Badlands } from "@/components/badlands.tsx";
import { readBadlands } from "@/fights/badlands.ts";
import { FIGHTS_COPY } from "@/ui/copy/fights.ts";
import { pageTitle } from "@/ui/copy/site.ts";

export const metadata: Metadata = { title: pageTitle(FIGHTS_COPY.badlands) };
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
