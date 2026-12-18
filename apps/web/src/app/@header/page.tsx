import type { JSX } from "react";
import { HeaderLinksAt } from "@/server/views/site/header-links.tsx";

export default function HomeHeaderSlot(): JSX.Element {
  return <HeaderLinksAt path={[]} />;
}
