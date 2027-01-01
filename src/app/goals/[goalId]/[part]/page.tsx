import type { Metadata, Viewport } from "next";
import type { JSX } from "react";
import { goalMetadata, goalPage } from "@/web/features/goals/goal-page.tsx";

type Props = PageProps<"/goals/[goalId]/[part]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [address, query] = await Promise.all([params, searchParams]);
  return await goalMetadata({ ...address, query });
}

export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default async function Page({ params, searchParams }: Props): Promise<JSX.Element> {
  const [address, query] = await Promise.all([params, searchParams]);
  return await goalPage({ ...address, query });
}
