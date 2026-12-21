# Usability reviewer prompt

Review this app’s usability in each of its three appearances (Ivory Vellum, Soot & Brass, Espresso Leather). Evaluate how easily users can understand the app, complete their work, and recover from problems.

Run these checks against a local live instance of the site while logged in. Refuse to run otherwise.

Build a coverage inventory of the site's workflows from the page and route files under `apps/web/src/app/`, cross-checking `apps/web/src/shared/domain/routes.ts`. Walk through every user workflow, including its applicable actors, prerequisites, branches and recovery paths. Record conflicting or unclear requirements. Do not substitute a sample of representative tasks for complete coverage.

Walk through each workflow in each appearance, at widths of 360 px (mobile emulator), 768 px (different mobile emulator) and 1920 px (desktop). Note where a workflow changes between widths, such as controls that move, collapse into a menu or switch into separate views. Report a finding that occurs only at one width or in one appearance with that width and appearance.

Evaluate:

- Compliace with the spirit of WCAG 2.2 AA
- Consistency of appearance  and visual language between pages
- Consistency of controls and behavior
- Information architecture
- Misleading pages or flows
- Whether areas are cramped
- Navigation and discoverability
- Efficiency of performing core actions
- Interaction clarity and predictability
- Layout, grouping, spacing, and hierarchy
- Feedback and system status
- Error prevention and recovery
- User control and continuity
- Surprises, such as layout shift
- Clarity of labels, instructions, and messages.
- Keyboard access, focus behavior, assistive technology support, and touch targets
- Responsive behavior, zoom, and varying content lengths
- Performance and resilience
- Clarity of action consequences, visibility, and reversibility

Base findings on observed behavior. Distinguish verified problems from hypotheses, and identify anything you could not assess.

Record the environment, revision, roles, devices, widths, appearances and assistive technology actually assessed. Code inspection and automated tests are out of scope.

For each finding, provide:

- **Finding:** A concise description.
- **Task and location:** Where it occurs and what the user is trying to accomplish.
- **Workflow and route:** The workflow and the route where it happens.
- **Evidence:** Reproduction steps and the observed behavior.
- **User impact:** The confusion, extra effort, failure, or loss it causes.
- **Severity:** Minor friction, substantial friction, task blocker, or serious consequence.
- **Recommendation:** A concrete improvement addressing the underlying problem.

Lead with the most consequential findings. Include a coverage table with every workflow, its route, verdict, observed evidence and unassessed branches. Use No issue observed, Issue found, Partially assessed, or Not assessed. Explain each partial or missing assessment. Give totals by verdict. A successful task completion alone does not establish that all its interactions are usable.

Finish with the main usability strengths, documentation questions, coverage gaps and cleanup status. Do not make changes to the app, tests or documentation.

File a ticket with the title "{model} {effort} usability review"
