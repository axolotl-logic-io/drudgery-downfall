import type { Metadata } from "next";
import type { JSX } from "react";
import { Badlands } from "@/client/features/fights/badlands.tsx";
import { requireUser } from "@/server/auth/current-user.ts";
import { readBadlands } from "@/server/views/fights/badlands.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { pageTitle } from "@/shared/presentation/copy/site.ts";

export const metadata: Metadata = { title: pageTitle(FIGHTS_COPY.badlands) };
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
