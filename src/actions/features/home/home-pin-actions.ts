"use server";

import type { UserAction } from "@/actions/shared/user-action.ts";
import { widgetPinAction } from "@/actions/shared/widget-pin-action.ts";
import type { HomeWidget } from "@/domain/features/home/home-pins.ts";
import type { PinChange } from "@/domain/features/passages/passage-pin-layout.ts";
import { HOME_PAGE } from "@/server/features/pins/widget-pins.ts";

const changeHomePinAction: UserAction<PinChange<HomeWidget>> = widgetPinAction(HOME_PAGE, "home");

export { changeHomePinAction };
