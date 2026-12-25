import { createTranslator } from "next-intl";
import messages from "#messages/en.json" with { type: "json" };

const t = createTranslator({ locale: "en", messages });

export { t };
