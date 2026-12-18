import type { JSX } from "react";
import { SignedInHeader } from "@/server/views/site/signed-in-header.tsx";

export default function DefaultHeader(): Promise<JSX.Element> {
  return SignedInHeader();
}
