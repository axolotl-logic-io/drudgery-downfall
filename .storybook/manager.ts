import { addons } from "storybook/manager-api";
import { SITE_THEME } from "./site-theme.ts";
import "./review-marks.ts";

addons.setConfig({ theme: SITE_THEME });
