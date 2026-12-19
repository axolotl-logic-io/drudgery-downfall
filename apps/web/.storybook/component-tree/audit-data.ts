import { AUDIT_LIMITS, type ComponentAudit } from "./component-audit.ts";

// The component audit of the current source. Storybook's component audit
// plugin (component-audit-plugin.ts) replaces this module with the real
// audit; this empty one only gives the type checker its shape.
const AUDIT: ComponentAudit = {
  components: [],
  doctor: {
    ran: false,
    reason: "The component audit plugin did not run.",
  },
  limits: AUDIT_LIMITS,
};

export { AUDIT };
