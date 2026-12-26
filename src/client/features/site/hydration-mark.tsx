"use client";

import { useEffect } from "react";
import { HYDRATED_ATTRIBUTE } from "@/client/shared/use-hydrated.ts";

function HydrationMark(): null {
  useEffect(() => {
    document.documentElement.setAttribute(HYDRATED_ATTRIBUTE, "");
  }, []);
  return null;
}

export { HydrationMark };
