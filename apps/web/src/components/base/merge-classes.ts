import { extendTailwindMerge } from "tailwind-merge";

const mergeClasses = extendTailwindMerge({
  extend: {
    theme: {
      font: [
        "action",
        "body",
        "display",
        "heading",
        "initial",
        "label",
        "mono",
        "timer-body",
        "timer-numeral",
        "timer-phase",
        "export-mono",
        "export-serif",
      ],
      radius: ["action", "bar", "box", "control", "frame"],
      spacing: ["header-gutter", "target"],
      shadow: ["control", "frame", "raised"],
      text: [
        "export-word",
        "finder-name",
        "finder-name-compact",
        "folio-initial",
        "header-title",
        "page-heading",
        "page-heading-phone",
        "grimoire-title",
        "seal",
        "section-heading",
        "segmented-tab",
        "site-title",
        "site-title-wide",
        "step-number",
        "timer-dial-label",
        "timer-hours",
        "timer-page-hours",
        "timer-page-number",
        "timer-page-phase",
      ],
    },
  },
});

export { mergeClasses };
