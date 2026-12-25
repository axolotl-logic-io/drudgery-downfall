import type { JSX, ReactNode } from "react";
import { TextLink } from "@/components/base/typography.tsx";

type LinkedName = (name: ReactNode) => JSX.Element;

/** Links a tagged name in a credit message to its source. */
function sourceLink(href: string): LinkedName {
  function linkName(name: ReactNode): JSX.Element {
    return (
      <TextLink as="a" href={href}>
        {name}
      </TextLink>
    );
  }
  return linkName;
}

/** Links a tagged licence name in a credit message to the licence text. */
function licenseLink(file: string): LinkedName {
  function linkName(name: ReactNode): JSX.Element {
    return (
      <TextLink href={`/licenses/${file}`} prefetch={false} rel="license">
        {name}
      </TextLink>
    );
  }
  return linkName;
}

export { licenseLink, sourceLink };
