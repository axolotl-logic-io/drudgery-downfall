import type { JSX } from "react";
import { SiteHeader } from "@/components/features/site/site-header.tsx";

export default function DefaultHeader(): Promise<JSX.Element> {
  return SiteHeader();
}
