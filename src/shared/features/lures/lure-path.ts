import type { Route } from "next";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import { STORE_PATH } from "@/shared/constants/routes.ts";

/** The element in the Store that offers a monster's lure. */
function lureElementId(monster: MonsterId): string {
  return `lure-${monster}`;
}

/** Where someone can buy a monster's lure. */
function lurePath(monster: MonsterId): Route {
  return `${STORE_PATH}#${lureElementId(monster)}`;
}

export { lureElementId, lurePath };
