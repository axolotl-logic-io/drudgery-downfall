// These commands run in CI jobs that use the network, where a cold runner can be slow.
const SCHEMA_CHECK_BUDGET = { name: "schema lint", timeout: 60_000 };
const BRANCH_PROTECTION_BUDGET = { name: "branch protection", timeout: 60_000 };

// Process identity is checked before trying to stop a development server.
const PROCESS_INFO_BUDGET = {
  name: "development server identity",
  timeout: 10_000,
};

export { BRANCH_PROTECTION_BUDGET, PROCESS_INFO_BUDGET, SCHEMA_CHECK_BUDGET };
