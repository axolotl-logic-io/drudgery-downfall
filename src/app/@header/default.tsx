import type { JSX } from "react";
import { SiteHeader } from "@/web/features/site/site-header.tsx";

export default function DefaultHeader(): Promise<JSX.Element> {
  return SiteHeader();
}
