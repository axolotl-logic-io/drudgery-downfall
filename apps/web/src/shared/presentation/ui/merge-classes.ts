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
      shadow: ["add-box-field", "control", "frame", "raised"],
      text: [
        "dense",
        "export-heading",
        "export-tab",
        "export-word",
        "finder-name",
        "finder-name-compact",
        "folio-initial",
        "header-title",
        "month-label",
        "page-heading",
        "page-heading-phone",
        "quest-title",
        "seal",
        "section-heading",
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
