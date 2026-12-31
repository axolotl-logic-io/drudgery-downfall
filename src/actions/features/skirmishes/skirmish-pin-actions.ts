"use server";

import type { UserAction } from "@/actions/shared/user-action.ts";
import { widgetPinAction } from "@/actions/shared/widget-pin-action.ts";
import type { PinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import type { SkirmishWidget } from "@/domain/features/skirmishes/skirmish-pins.ts";
import { SKIRMISH_PAGE } from "@/server/features/pins/widget-pins.ts";

const changeSkirmishPinAction: UserAction<PinChange<SkirmishWidget>> = widgetPinAction(
  SKIRMISH_PAGE,
  "skirmish",
);

export { changeSkirmishPinAction };
