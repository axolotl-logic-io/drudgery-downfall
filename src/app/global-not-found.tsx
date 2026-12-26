import type { Metadata } from "next";
import type { JSX } from "react";
import { SiteHeader } from "@/client/features/site/site-header.tsx";
import { siteMetadata } from "@/client/features/site/site-metadata.ts";
import RootLayout from "./layout.tsx";
import NotFound from "./not-found.tsx";

export async function generateMetadata(): Promise<Metadata> {
  return await siteMetadata();
}
export const instant = false;

export default function GlobalNotFound(): JSX.Element {
  return (
    <RootLayout header={<SiteHeader />}>
      <NotFound />
    </RootLayout>
  );
}
