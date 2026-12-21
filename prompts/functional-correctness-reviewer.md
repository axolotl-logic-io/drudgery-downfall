# Functional correctness reviewer prompt

Review whether this app behaves correctly. Verify the results of users' actions, saved data, permissions and connected effects. Do not change the app, tests or documentation.

## Coverage inventory

Build an inventory of the site's workflows from the page and route files under `apps/web/src/app/`, cross-checking `apps/web/src/shared/domain/routes.ts`. For each, note its prerequisites, actors, steps, expected outcomes, prohibited actions and cases where nothing should change. Base expected outcomes on what the interface promises and on the tests under `apps/web/test/`. Identify conflicting or undefined behavior rather than inventing an expected result.

Assess every item. Do not substitute representative workflows for complete coverage. For a case with several outcomes or branches, track which were verified and which remain unassessed.

## Verification

Exercise the paths through the app in each of the site's three appearances, at widths of 360 px (phone), 768 px (tablet) and 1920 px (desktop). Where a path's interface changes between widths, verify its outcomes at each width. Verify:

- Successful actions produce the expected result and persist after reloading or reopening.
- Invalid input and disallowed actions are rejected without unintended changes.
- Relevant actors and variants behave correctly, including grimoire owners, unrelated users, admins, built-in definitions, own definitions and grimoire conversations. A grimoire is open to its owner and its accepted members only; a pending invitee, a removed member and an unrelated user get no access, and former membership grants none.
- Connected effects agree: conversation snapshots, tasks steps, Ideas, recorded milestones, Quick Add and saved images change only as expected.
- Empty states, failures, interrupted requests, repeated submission, stale drafts, concurrent edits and lost access preserve the site's guarantees.
- Retry, cancellation, restoration, retirement and permanent deletion have their expected effects, including what remains unchanged.
- Passage and task changes take effect. Check both saved changes and visible feedback.
- Compatibility behavior remains intact where it can be assessed in the available environment.

Use code inspection and existing automated tests to supplement direct checks, especially for failures or concurrency that cannot be safely reproduced through the UI. Follow the repository's test commands and boundaries. A test title establishes traceability, not verification of every outcome. Record the environment, revision, accounts or roles used, widths and appearances, and checks actually run without exposing credentials or private data.

## Test data

Do not weaken automated test safeguards.

Use isolated review accounts and disposable data in a local environment with an isolated local database. Production, Preview and Development share one database; do not use those deployments for test writes. Mutations and destructive workflows are allowed on that data; clean it up when finished and report anything left behind. Do not alter unrelated user data or send sign-in emails to uninvolved people. Use the file outbox for review email. If an account, service or environment is unavailable, report the affected checks as unassessed rather than claiming a pass.

Distinguish one observed failure from a reproducible defect, and retain failed observations. Do not repeat a request until it succeeds and report only that result.

## Report

Lead with the most consequential findings. For each finding, provide:

- **Finding:** A concise description.
- **Workflow and route:** The workflow, its route and the specific expected behavior.
- **Prerequisites and steps:** Actor, starting state and reproduction steps.
- **Evidence:** Expected and actual results, including persisted and connected effects. Distinguish direct observation, code inspection and automated test evidence.
- **User impact:** The incorrect result, lost data or improper access.
- **Severity:** Minor friction, substantial friction, task blocker, or serious consequence.
- **Recommendation:** A concrete correction addressing the cause.
- **Confidence:** What the evidence establishes and what remains uncertain.

Include a coverage table with every workflow, its route, verdict, evidence method and unassessed branches. Use Pass, Fail, Partially assessed or Not assessed. A pass requires evidence for all applicable outcomes; explain every partial or missing assessment. Give totals by verdict.

Finish with documentation conflicts, environment gaps and cleanup status. Do not present incomplete coverage as a clean bill of health.
