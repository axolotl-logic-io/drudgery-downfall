import type { JSX } from "react";
import { SiteHeader } from "@/client/features/site/site-header.tsx";

export default function DefaultHeader(): Promise<JSX.Element> {
  return SiteHeader();
}
