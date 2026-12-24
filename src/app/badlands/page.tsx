import type { Metadata } from "next";
import type { JSX } from "react";
import { Badlands } from "@/components/features/fights/badlands.tsx";
import { readBadlands } from "@/components/features/fights/badlands-reads.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";

export const metadata: Metadata = { title: FIGHTS_COPY.title };
export default async function BadlandsPage(): Promise<JSX.Element> {
  const user = await requireUser();
  return <Badlands view={await readBadlands(user.id)} />;
}
