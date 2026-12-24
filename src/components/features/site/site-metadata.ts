// The metadata every root layout exports.
import type { Metadata } from "next";
import { SITE_COPY } from "@/copy/shared/site.ts";

const SITE_METADATA: Metadata = {
  title: SITE_COPY.name,
  description: SITE_COPY.tagline,
  applicationName: SITE_COPY.name,
};

export { SITE_METADATA };
